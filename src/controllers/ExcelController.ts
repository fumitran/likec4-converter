import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Element } from '../entities/Element';
import { Relationship } from '../entities/Relationship';
import { DeploymentNode } from '../entities/DeploymentNode';
import { LikeC4View } from '../entities/LikeC4View';
import { LikeC4Specification } from '../entities/LikeC4Specification';
import { C4ModelService } from '../services/C4ModelService';
import { C4LogicalService } from '../services/C4LogicalService';
import { C4DeploymentService } from '../services/C4DeploymentService';
import { C4LikeC4SpecificationService } from '../services/C4LikeC4SpecificationService';
import { C4CommonDeploymentService } from '../services/C4CommonDeploymentService';
import { ExcelReaderService } from '../services/ExcelReaderService';
import { FileWriter } from '../utils/fileWriter';

export class ExcelController {
  private modelService: C4ModelService;
  private logicalService: C4LogicalService;
  private deploymentService: C4DeploymentService;
  private specService: C4LikeC4SpecificationService;
  private commonDeploymentService: C4CommonDeploymentService;
  private excelReader: ExcelReaderService;
  private fileWriter: FileWriter;

  constructor() {
    const elementRepo = AppDataSource.getRepository(Element);
    const relationshipRepo = AppDataSource.getRepository(Relationship);
    const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
    const viewRepo = AppDataSource.getRepository(LikeC4View);
    const specRepo = AppDataSource.getRepository(LikeC4Specification);

    this.modelService = new C4ModelService(elementRepo);
    this.logicalService = new C4LogicalService(elementRepo, relationshipRepo, viewRepo);
    this.deploymentService = new C4DeploymentService(elementRepo, relationshipRepo, deploymentNodeRepo, viewRepo);
    this.specService = new C4LikeC4SpecificationService(specRepo);
    this.commonDeploymentService = new C4CommonDeploymentService(deploymentNodeRepo);
    this.excelReader = new ExcelReaderService();
    this.fileWriter = new FileWriter();
  }

  /**
   * POST /api/excel/write-files
   * Generate C4 files for ALL systems found in the Excel file
   */
  writeAllFilesFromExcel = async (req: Request, res: Response): Promise<void> => {
    try {
      const { fileTypes } = req.body;
      const filesToGenerate: string[] = fileTypes || ['model', 'logical', 'deployment'];

      const allSystems = await this.excelReader.loadAllSystems();

      if (allSystems.size === 0) {
        res.status(404).json({
          success: false,
          message: 'No systems found in the Excel file',
        });
        return;
      }

      const results: Array<{
        systemAlias: string;
        files: string[];
        errors: string[];
      }> = [];

      for (const [systemAlias, data] of allSystems) {
        const systemResult = await this.generateFilesForSystem(
          systemAlias,
          data,
          filesToGenerate
        );
        results.push({ systemAlias, ...systemResult });
      }

      const totalFiles = results.reduce((sum, r) => sum + r.files.length, 0);
      const totalErrors = results.reduce((sum, r) => sum + r.errors.length, 0);

      res.status(200).json({
        success: true,
        message: `Processed ${allSystems.size} system(s), generated ${totalFiles} file(s)`,
        systems: results,
        ...(totalErrors > 0 && { totalErrors }),
      });
    } catch (error: any) {
      console.error('Error in writeAllFilesFromExcel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to generate files from Excel',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/excel/:systemAlias/write-files
   * Generate C4 files for a single system from the Excel file
   */
  writeFilesFromExcel = async (req: Request, res: Response): Promise<void> => {
    try {
      const { systemAlias } = req.params;
      const { fileTypes } = req.body;

      if (!systemAlias) {
        res.status(400).json({
          success: false,
          message: 'System alias is required',
        });
        return;
      }

      const filesToGenerate: string[] = fileTypes || ['model', 'logical', 'deployment'];

      let data;
      try {
        data = await this.excelReader.loadSystem(systemAlias);
      } catch (err: any) {
        res.status(404).json({
          success: false,
          message: err.message,
        });
        return;
      }

      const { files, errors } = await this.generateFilesForSystem(
        systemAlias,
        data,
        filesToGenerate
      );

      if (files.length > 0) {
        res.status(200).json({
          success: true,
          message: `Successfully generated ${files.length} file(s) for system '${systemAlias}'`,
          files,
          ...(errors.length > 0 && { errors }),
        });
      } else {
        res.status(500).json({
          success: false,
          message: `Failed to generate any files for system '${systemAlias}'`,
          errors,
        });
      }
    } catch (error: any) {
      console.error('Error in writeFilesFromExcel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to generate files from Excel',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/excel/generate-common-deployment
   * Generate common.deployment.c4 from the "Tree" sheet in Excel
   */
  generateCommonFromExcel = async (_req: Request, res: Response): Promise<void> => {
    try {
      const treeNodes = await this.excelReader.loadTreeNodes();

      if (treeNodes.length === 0) {
        res.status(404).json({
          success: false,
          message: 'No infrastructure nodes found in Excel file (check "Tree" sheet)',
        });
        return;
      }

      const content = this.commonDeploymentService.generateCommonDeploymentFileFromData(treeNodes);
      await this.fileWriter.writeCommonDeploymentFile(content);

      res.status(200).json({
        success: true,
        message: `common.deployment.c4 generated from Excel (${treeNodes.length} nodes)`,
        file: 'common.deployment.c4',
        nodeCount: treeNodes.length,
      });
    } catch (error: any) {
      console.error('Error in generateCommonFromExcel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to generate common.deployment.c4 from Excel',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/excel/generate-specs
   * Generate shared/specs.c4 from "Danh mục Data" and "Sheet2" sheets in Excel
   */
  generateSpecsFromExcel = async (_req: Request, res: Response): Promise<void> => {
    try {
      const specs = await this.excelReader.loadSpecifications();

      if (specs.length === 0) {
        res.status(404).json({
          success: false,
          message: 'No specifications found in Excel file (check "Danh mục Data" sheet)',
        });
        return;
      }

      const result = await this.specService.writeSpecificationFileFromData(specs);

      if (!result.success) {
        res.status(500).json({
          success: false,
          message: 'Failed to generate specs.c4 from Excel',
          error: result.error,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: `specs.c4 generated from Excel (${specs.length} specifications)`,
        filePath: result.filePath,
        count: specs.length,
      });
    } catch (error: any) {
      console.error('Error in generateSpecsFromExcel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to generate specs from Excel',
        error: error.message,
      });
    }
  };

  /**
   * Core helper: generate all requested file types for one system and write to disk
   */
  private async generateFilesForSystem(
    systemAlias: string,
    data: Awaited<ReturnType<ExcelReaderService['loadSystem']>>,
    filesToGenerate: string[]
  ): Promise<{ files: string[]; errors: string[] }> {
    const { system, containers, relationships, deploymentNodes, views } = data;
    const systemCode = system.code || systemAlias.replace(/^s_/i, '').toUpperCase();

    const generatedFiles: string[] = [];
    const errors: string[] = [];

    if (filesToGenerate.includes('model')) {
      try {
        console.log(`[Excel] Generating ${systemCode}._a.model.c4...`);
        const content = this.modelService.generateModelFileFromData(system, containers);
        await this.fileWriter.writeModelFile(systemCode, content);
        generatedFiles.push(`s_${systemCode}/${systemCode}._a.model.c4`);
      } catch (err: any) {
        errors.push(`Model file [${systemAlias}]: ${err.message}`);
      }
    }

    if (filesToGenerate.includes('logical')) {
      try {
        console.log(`[Excel] Generating ${systemCode}._c.logical.c4...`);
        const content = this.logicalService.generateLogicalFileFromData(
          system,
          containers,
          relationships
        );
        await this.fileWriter.writeLogicalFile(systemCode, content);
        generatedFiles.push(`s_${systemCode}/${systemCode}._c.logical.c4`);
      } catch (err: any) {
        errors.push(`Logical file [${systemAlias}]: ${err.message}`);
      }

      try {
        console.log(`[Excel] Generating ${systemCode}._k.logical_view.c4...`);
        const logicalViews = views.filter(v => v.viewType === 'logical');
        const content = await this.logicalService.generateLogicalViewFileFromData(
          system,
          containers,
          logicalViews
        );
        await this.fileWriter.writeLogicalViewFile(systemCode, content);
        generatedFiles.push(`s_${systemCode}/${systemCode}._k.logical_view.c4`);
      } catch (err: any) {
        errors.push(`Logical view file [${systemAlias}]: ${err.message}`);
      }
    }

    if (filesToGenerate.includes('deployment')) {
      try {
        console.log(`[Excel] Generating ${systemCode}._e.deployment.c4...`);
        const content = await this.deploymentService.generateDeploymentFileFromData(
          system,
          containers,
          relationships,
          deploymentNodes
        );
        await this.fileWriter.writeDeploymentFile(systemCode, content);
        generatedFiles.push(`s_${systemCode}/${systemCode}._e.deployment.c4`);
      } catch (err: any) {
        errors.push(`Deployment file [${systemAlias}]: ${err.message}`);
      }

      try {
        console.log(`[Excel] Generating ${systemCode}._s.deployment_view.c4...`);
        const deploymentViews = views.filter(v => v.viewType === 'deployment');
        const content = await this.deploymentService.generateDeploymentViewFileFromData(
          system,
          deploymentNodes,
          deploymentViews
        );
        await this.fileWriter.writeDeploymentViewFile(systemCode, content);
        generatedFiles.push(`s_${systemCode}/${systemCode}._s.deployment_view.c4`);
      } catch (err: any) {
        errors.push(`Deployment view file [${systemAlias}]: ${err.message}`);
      }
    }

    return { files: generatedFiles, errors };
  }
}
