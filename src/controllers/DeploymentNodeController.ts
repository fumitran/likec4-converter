import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { DeploymentNode } from '../entities/DeploymentNode';
import { Relationship } from '../entities/Relationship';
import { Element } from '../entities/Element';
import { C4CommonDeploymentService } from '../services/C4CommonDeploymentService';
import { C4DeploymentService } from '../services/C4DeploymentService';
import { FileWriter } from '../utils/fileWriter';

export class DeploymentNodeController {
  /**
   * Test DSL content for common.deployment.c4 (without writing to file)
   * POST /api/deployment/common/test-dsl
   * Returns raw DSL content as text/plain
   */
  static async previewDeploymentContent(req: Request, res: Response) {
    try {
      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
      const service = new C4CommonDeploymentService(deploymentNodeRepo);

      console.log('Generating test DSL content for common.deployment.c4...');

      // Generate content only (don't write to file)
      const content = await service.generateCommonDeploymentFile();

      // Return raw DSL content as text/plain
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(content);
    } catch (error: any) {
      console.error('Error generating test DSL:', error);
      res.status(500).send(`Error: ${error.message}`);
    }
  }

  /**
   * Generate common.deployment.c4 file from database
   * POST /api/deployment/common/generate
   */
  static async generateCommonDeployment(req: Request, res: Response) {
    try {
      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
      const service = new C4CommonDeploymentService(deploymentNodeRepo);
      const fileWriter = new FileWriter();

      console.log('Generating common.deployment.c4...');

      // Generate content
      const content = await service.generateCommonDeploymentFile();

      // Write to file
      await fileWriter.writeCommonDeploymentFile(content);

      console.log('common.deployment.c4 generated successfully');

      res.json({
        success: true,
        message: 'common.deployment.c4 file generated successfully',
        file: 'Likec4Mono/common.deployment.c4',
      });
    } catch (error: any) {
      console.error('Error generating common.deployment.c4:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Get all available system codes
   * GET /api/deployment/systems
   */
  static async getAvailableSystems(req: Request, res: Response) {
    try {
      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
      const relationshipRepo = AppDataSource.getRepository(Relationship);
      const elementRepo = AppDataSource.getRepository(Element);
      const service = new C4DeploymentService(elementRepo, relationshipRepo, deploymentNodeRepo);

      const systemCodes = await service.getAvailableSystemCodes();

      res.json({
        success: true,
        data: systemCodes,
      });
    } catch (error: any) {
      console.error('Error getting available systems:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Get all deployment nodes
   * GET /api/deployment/nodes
   */
  static async getAllNodes(req: Request, res: Response) {
    try {
      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
      const service = new C4CommonDeploymentService(deploymentNodeRepo);

      const tree = await service.getDeploymentTree();

      res.json({
        success: true,
        data: tree,
      });
    } catch (error: any) {
      console.error('Error getting deployment nodes:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Get deployment nodes by path pattern
   * GET /api/deployment/nodes/search?path=UAT/MB
   */
  static async getNodesByPath(req: Request, res: Response) {
    try {
      const { path: pathPattern } = req.query;

      if (!pathPattern || typeof pathPattern !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Path pattern is required',
        });
      }

      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
      const service = new C4CommonDeploymentService(deploymentNodeRepo);

      const nodes = await service.getNodesByPathPattern(pathPattern);

      res.json({
        success: true,
        data: nodes,
      });
    } catch (error: any) {
      console.error('Error searching deployment nodes:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Get deployment node by alias
   * GET /api/deployment/nodes/:alias
   */
  static async getNodeByAlias(req: Request, res: Response) {
    try {
      const { alias } = req.params;

      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
      const service = new C4CommonDeploymentService(deploymentNodeRepo);

      const node = await service.getNodeByAlias(alias);

      if (!node) {
        return res.status(404).json({
          success: false,
          error: `Deployment node with alias '${alias}' not found`,
        });
      }

      // Get children
      const children = await service.getChildren(alias);

      res.json({
        success: true,
        data: {
          node,
          children,
        },
      });
    } catch (error: any) {
      console.error('Error getting deployment node:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Create deployment node
   * POST /api/deployment/nodes
   */
  static async createNode(req: Request, res: Response) {
    try {
      const {
        alias,
        title,
        nodeType,
        systemAlias,
        parentAlias,
        sortOrder,
        instanceOf,
        description,
        tags,
        status,
      } = req.body;

      if (!alias) {
        return res.status(400).json({
          success: false,
          error: 'alias is required',
        });
      }

      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);

      // Check if alias already exists
      const existing = await deploymentNodeRepo.findOne({ where: { alias } });
      if (existing) {
        return res.status(400).json({
          success: false,
          error: `Deployment node with alias '${alias}' already exists`,
        });
      }

      // Create new node
      const node = deploymentNodeRepo.create({
        alias,
        title,
        nodeType,
        systemAlias,
        parentAlias,
        sortOrder: sortOrder || 0,
        instanceOf,
        description,
        tags,
        status: status || 'active',
      });

      await deploymentNodeRepo.save(node);

      res.status(201).json({
        success: true,
        message: 'Deployment node created successfully',
        data: node,
      });
    } catch (error: any) {
      console.error('Error creating deployment node:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Update deployment node
   * PUT /api/deployment/nodes/:alias
   */
  static async updateNode(req: Request, res: Response) {
    try {
      const { alias } = req.params;
      const {
        title,
        nodeType,
        systemAlias,
        parentAlias,
        sortOrder,
        instanceOf,
        description,
        tags,
        status,
      } = req.body;

      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);

      const node = await deploymentNodeRepo.findOne({ where: { alias } });
      if (!node) {
        return res.status(404).json({
          success: false,
          error: `Deployment node with alias '${alias}' not found`,
        });
      }

      // Update fields
      if (title !== undefined) node.title = title;
      if (nodeType !== undefined) node.nodeType = nodeType;
      if (systemAlias !== undefined) node.systemAlias = systemAlias;
      if (parentAlias !== undefined) node.parentAlias = parentAlias;
      if (sortOrder !== undefined) node.sortOrder = sortOrder;
      if (instanceOf !== undefined) node.instanceOf = instanceOf;
      if (description !== undefined) node.description = description;
      if (tags !== undefined) node.tags = tags;
      if (status !== undefined) node.status = status;

      await deploymentNodeRepo.save(node);

      res.json({
        success: true,
        message: 'Deployment node updated successfully',
        data: node,
      });
    } catch (error: any) {
      console.error('Error updating deployment node:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }

  /**
   * Delete deployment node
   * DELETE /api/deployment/nodes/:alias
   */
  static async deleteNode(req: Request, res: Response) {
    try {
      const { alias } = req.params;

      const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);

      const node = await deploymentNodeRepo.findOne({ where: { alias } });
      if (!node) {
        return res.status(404).json({
          success: false,
          error: `Deployment node with alias '${alias}' not found`,
        });
      }

      // Check if node has children
      const children = await deploymentNodeRepo.find({
        where: { parentAlias: alias },
      });

      if (children.length > 0) {
        return res.status(400).json({
          success: false,
          error: `Cannot delete node with children. Delete children first or use cascade delete.`,
        });
      }

      await deploymentNodeRepo.remove(node);

      res.json({
        success: true,
        message: 'Deployment node deleted successfully',
      });
    } catch (error: any) {
      console.error('Error deleting deployment node:', error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }
}
