import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Element } from '../entities/Element';
import { Relationship } from '../entities/Relationship';
import { DeploymentNode } from '../entities/DeploymentNode';
import { LikeC4View } from '../entities/LikeC4View';
import { ElementService } from '../services/ElementService';
import { C4ElementDslService } from '../services/C4ElementDslService';
import { C4ModelService } from '../services/C4ModelService';
import { C4LogicalService } from '../services/C4LogicalService';
import { C4DeploymentService } from '../services/C4DeploymentService';
import { FileWriter } from '../utils/fileWriter';

export class ElementController {
  private elementService: ElementService;
  private dslService: C4ElementDslService;
  private modelService: C4ModelService;
  private logicalService: C4LogicalService;
  private deploymentService: C4DeploymentService;
  private fileWriter: FileWriter;

  constructor() {
    const elementRepo = AppDataSource.getRepository(Element);
    const relationshipRepo = AppDataSource.getRepository(Relationship);
    const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
    const viewRepo = AppDataSource.getRepository(LikeC4View);
    
    this.elementService = new ElementService(elementRepo);
    this.dslService = new C4ElementDslService(elementRepo);
    this.modelService = new C4ModelService(elementRepo);
    this.logicalService = new C4LogicalService(elementRepo, relationshipRepo, viewRepo);
    this.deploymentService = new C4DeploymentService(elementRepo, relationshipRepo, deploymentNodeRepo, viewRepo);
    this.fileWriter = new FileWriter();
  }

  /**
   * POST /api/elements
   * Create new element
   */
  create = async (req: Request, res: Response): Promise<void> => {
    try {
      const elementData = req.body;

      // Validate
      const errors = this.elementService.validateElement(elementData);
      if (errors.length > 0) {
        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors,
        });
        return;
      }

      const element = await this.elementService.createElement(elementData);

      res.status(201).json({
        success: true,
        message: 'Element created successfully',
        data: element,
      });
    } catch (error: any) {
      console.error('Error in create:', error);

      if (error.message.includes('already exists') || 
          error.message.includes('not found')) {
        res.status(409).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to create element',
          error: error.message,
        });
      }
    }
  };

  /**
   * GET /api/element-system/:systemAlias
   * Get all elements by system alias
   */
  getBySystemAlias = async (req: Request, res: Response): Promise<void> => {
    try {
      const { systemAlias } = req.params;

      if (!systemAlias) {
        res.status(400).json({
          success: false,
          message: 'System alias is required',
        });
        return;
      }

      // Validate system exists
      const exists = await this.elementService.validateSystemExists(systemAlias);
      if (!exists) {
        res.status(404).json({
          success: false,
          message: `System with alias '${systemAlias}' not found`,
        });
        return;
      }

      // Get elements
      const { system, children } = await this.elementService.findBySystemAlias(systemAlias);

      res.status(200).json({
        success: true,
        data: {
          system,
          children,
          totalCount: children.length,
        },
      });
    } catch (error: any) {
      console.error('Error in getBySystemAlias:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch elements',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/element-system/:systemAlias/test-dsl
   * Test DSL content generation for a system - returns plain text
   * Query params:
   *   - type: 'model' | 'logical' | 'logical_view' | 'deployment' | 'deployment_view' (default: 'model')
   */
  testDslContent = async (req: Request, res: Response): Promise<void> => {
    try {
      const { systemAlias } = req.params;
      const { type = 'model' } = req.query;

      if (!systemAlias) {
        res.status(400)
          .set('Content-Type', 'text/plain; charset=utf-8')
          .send('Error: System alias is required');
        return;
      }

      // Validate type parameter
      const validTypes = ['model', 'logical', 'logical_view', 'deployment', 'deployment_view'];
      if (!validTypes.includes(type as string)) {
        res.status(400)
          .set('Content-Type', 'text/plain; charset=utf-8')
          .send(`Error: Invalid type '${type}'. Must be one of: ${validTypes.join(', ')}`);
        return;
      }

      // Validate system exists and get system code
      const system = await this.elementService.findSystemByAlias(systemAlias);
      if (!system) {
        res.status(404)
          .set('Content-Type', 'text/plain; charset=utf-8')
          .send(`Error: System with alias '${systemAlias}' not found`);
        return;
      }

      const systemCode = system.code!;

      // Generate DSL content based on type
      let dslContent: string;
      
      switch (type) {
        case 'model':
          dslContent = await this.modelService.generateModelFile(systemAlias);
          break;
        
        case 'logical':
          dslContent = await this.logicalService.generateLogicalFile(systemAlias);
          break;
        
        case 'logical_view':
          dslContent = await this.logicalService.generateLogicalViewFile(systemAlias);
          break;
        
        case 'deployment':
          dslContent = await this.deploymentService.generateDeploymentFile(systemAlias);
          break;
        
        case 'deployment_view':
          dslContent = await this.deploymentService.generateDeploymentViewFile(systemAlias);
          break;
        
        default:
          dslContent = await this.modelService.generateModelFile(systemAlias);
      }

      // Return plain text
      res.status(200)
        .set('Content-Type', 'text/plain; charset=utf-8')
        .send(dslContent);
    } catch (error: any) {
      console.error('Error in testDslContent:', error);
      res.status(500)
        .set('Content-Type', 'text/plain; charset=utf-8')
        .send(`Error: ${error.message}`);
    }
  };

  /**
   * POST /api/element-system/:systemAlias/write-files
   * Generate and write all C4 files (model, logical, deployment) to system folder
   */
  writeFilesToFolder = async (req: Request, res: Response): Promise<void> => {
    try {
      const { systemAlias } = req.params;
      const { fileTypes } = req.body; // Optional: ['model', 'logical', 'deployment']

      if (!systemAlias) {
        res.status(400).json({
          success: false,
          message: 'System alias is required',
        });
        return;
      }

      // Validate system exists and get system code
      const system = await this.elementService.findSystemByAlias(systemAlias);
      if (!system) {
        res.status(404).json({
          success: false,
          message: `System with alias '${systemAlias}' not found`,
        });
        return;
      }

      const systemCode = system.code!;
      const filesToGenerate = fileTypes || ['model', 'logical', 'deployment'];
      const generatedFiles: string[] = [];
      const errors: string[] = [];

      // Generate and write model file
      if (filesToGenerate.includes('model')) {
        try {
          console.log(`Generating ${systemCode}._a.model.c4...`);
          const modelContent = await this.modelService.generateModelFile(systemAlias);
          await this.fileWriter.writeModelFile(systemCode, modelContent);
          generatedFiles.push(`s_${systemCode}/${systemCode}._a.model.c4`);
        } catch (error: any) {
          errors.push(`Model file: ${error.message}`);
        }
      }

      // Generate and write logical file
      if (filesToGenerate.includes('logical')) {
        try {
          console.log(`Generating ${systemCode}._c.logical.c4...`);
          const logicalContent = await this.logicalService.generateLogicalFile(systemAlias);
          await this.fileWriter.writeLogicalFile(systemCode, logicalContent);
          generatedFiles.push(`s_${systemCode}/${systemCode}._c.logical.c4`);
        } catch (error: any) {
          errors.push(`Logical file: ${error.message}`);
        }

        // Generate and write logical view file
        try {
          console.log(`Generating ${systemCode}._k.logical_view.c4...`);
          const logicalViewContent = await this.logicalService.generateLogicalViewFile(systemAlias);
          await this.fileWriter.writeLogicalViewFile(systemCode, logicalViewContent);
          generatedFiles.push(`s_${systemCode}/${systemCode}._k.logical_view.c4`);
        } catch (error: any) {
          errors.push(`Logical view file: ${error.message}`);
        }
      }

      // Generate and write deployment file
      if (filesToGenerate.includes('deployment')) {
        try {
          console.log(`Generating ${systemCode}._e.deployment.c4...`);
          const deploymentContent = await this.deploymentService.generateDeploymentFile(systemAlias);
          await this.fileWriter.writeDeploymentFile(systemCode, deploymentContent);
          generatedFiles.push(`s_${systemCode}/${systemCode}._e.deployment.c4`);
        } catch (error: any) {
          errors.push(`Deployment file: ${error.message}`);
        }

        // Generate and write deployment view file
        try {
          console.log(`Generating ${systemCode}._s.deployment_view.c4...`);
          const deploymentViewContent = await this.deploymentService.generateDeploymentViewFile(systemAlias);
          await this.fileWriter.writeDeploymentViewFile(systemCode, deploymentViewContent);
          generatedFiles.push(`s_${systemCode}/${systemCode}._s.deployment_view.c4`);
        } catch (error: any) {
          errors.push(`Deployment view file: ${error.message}`);
        }
      }

      // Return response
      if (generatedFiles.length > 0) {
        res.status(200).json({
          success: true,
          message: `Successfully generated ${generatedFiles.length} file(s)`,
          files: generatedFiles,
          ...(errors.length > 0 && { errors }),
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to generate any files',
          errors,
        });
      }
    } catch (error: any) {
      console.error('Error in writeFilesToFolder:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to write files',
        error: error.message,
      });
    }
  };
}
