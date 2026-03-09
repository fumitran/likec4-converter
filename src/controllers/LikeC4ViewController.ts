import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { LikeC4View, ViewType } from '../entities/LikeC4View';
import { Element } from '../entities/Element';
import { DeploymentNode } from '../entities/DeploymentNode';
import { LikeC4ViewService } from '../services/LikeC4ViewService';

export class LikeC4ViewController {
  private viewService: LikeC4ViewService;

  constructor() {
    const viewRepo = AppDataSource.getRepository(LikeC4View);
    const elementRepo = AppDataSource.getRepository(Element);
    const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
    this.viewService = new LikeC4ViewService(viewRepo, elementRepo, deploymentNodeRepo);
  }

  /**
   * GET /api/views
   * Get all views with optional filters
   */
  getAll = async (req: Request, res: Response): Promise<void> => {
    try {
      const { systemAlias, viewType, isActive } = req.query;

      let views: LikeC4View[];

      if (systemAlias && viewType) {
        views = await this.viewService.getViewsBySystemAndType(
          systemAlias as string,
          viewType as ViewType
        );
      } else if (systemAlias) {
        views = await this.viewService.getViewsBySystemAlias(systemAlias as string);
      } else if (isActive === 'true') {
        views = await this.viewService.getActiveViews();
      } else {
        views = await this.viewService.getAllViews();
      }

      res.status(200).json({
        success: true,
        data: views,
        count: views.length,
      });
    } catch (error: any) {
      console.error('Error in getAll:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch views',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/views/grouped
   * Get views grouped by system and type
   */
  getGrouped = async (req: Request, res: Response): Promise<void> => {
    try {
      const grouped = await this.viewService.getGroupedViews();

      res.status(200).json({
        success: true,
        data: grouped,
      });
    } catch (error: any) {
      console.error('Error in getGrouped:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch grouped views',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/views/:id
   * Get view by ID
   */
  getById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const view = await this.viewService.getViewById(id);

      if (!view) {
        res.status(404).json({
          success: false,
          message: `View with id '${id}' not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: view,
      });
    } catch (error: any) {
      console.error('Error in getById:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch view',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/views/system/:systemAlias
   * Get all views for a specific system
   */
  getBySystemAlias = async (req: Request, res: Response): Promise<void> => {
    try {
      const { systemAlias } = req.params;
      const { viewType } = req.query;

      let views: LikeC4View[];
      
      if (viewType) {
        views = await this.viewService.getViewsBySystemAndType(
          systemAlias,
          viewType as ViewType
        );
      } else {
        views = await this.viewService.getViewsBySystemAlias(systemAlias);
      }

      res.status(200).json({
        success: true,
        data: views,
        count: views.length,
      });
    } catch (error: any) {
      console.error('Error in getBySystemAlias:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch views',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/views
   * Create new view
   */
  create = async (req: Request, res: Response): Promise<void> => {
    try {
      const viewData = req.body;

      // Validate
      const errors = this.viewService.validateView(viewData);
      if (errors.length > 0) {
        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors,
        });
        return;
      }

      const view = await this.viewService.createView(viewData);

      res.status(201).json({
        success: true,
        message: 'View created successfully',
        data: view,
      });
    } catch (error: any) {
      console.error('Error in create:', error);
      
      if (error.message.includes('already exists')) {
        res.status(409).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to create view',
          error: error.message,
        });
      }
    }
  };

  /**
   * POST /api/views/bulk
   * Bulk create views
   */
  bulkCreate = async (req: Request, res: Response): Promise<void> => {
    try {
      const viewsData = req.body;

      if (!Array.isArray(viewsData)) {
        res.status(400).json({
          success: false,
          message: 'Request body must be an array of views',
        });
        return;
      }

      const result = await this.viewService.bulkCreateViews(viewsData);

      const statusCode = result.created.length > 0 ? (result.errors.length > 0 ? 207 : 201) : 400;

      res.status(statusCode).json({
        success: result.errors.length === 0,
        message: `Created ${result.created.length} out of ${viewsData.length} views`,
        created: result.created,
        createdCount: result.created.length,
        errors: result.errors,
        errorCount: result.errors.length,
      });
    } catch (error: any) {
      console.error('Error in bulkCreate:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to bulk create views',
        error: error.message,
      });
    }
  };

  /**
   * PUT /api/views/:id
   * Update view
   */
  update = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updateData = req.body;

      const view = await this.viewService.updateView(id, updateData);

      if (!view) {
        res.status(404).json({
          success: false,
          message: `View with id '${id}' not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'View updated successfully',
        data: view,
      });
    } catch (error: any) {
      console.error('Error in update:', error);
      
      if (error.message.includes('already exists')) {
        res.status(409).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to update view',
          error: error.message,
        });
      }
    }
  };

  /**
   * DELETE /api/views/:id
   * Delete view
   */
  delete = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const deleted = await this.viewService.deleteView(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          message: `View with id '${id}' not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'View deleted successfully',
      });
    } catch (error: any) {
      console.error('Error in delete:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete view',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/views/logical
   * Create new logical view (without elements)
   */
  createLogicalView = async (req: Request, res: Response): Promise<void> => {
    try {
      const viewData = req.body;

      const view = await this.viewService.createLogicalView(viewData);

      res.status(201).json({
        success: true,
        message: 'Logical view created successfully',
        data: view,
      });
    } catch (error: any) {
      console.error('Error in createLogicalView:', error);
      
      if (error.message.includes('already exists')) {
        res.status(409).json({
          success: false,
          message: error.message,
        });
      } else if (error.message.includes('should not be provided')) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to create logical view',
          error: error.message,
        });
      }
    }
  };

  /**
   * POST /api/views/deployment
   * Create new deployment view (without deployment nodes)
   */
  createDeploymentView = async (req: Request, res: Response): Promise<void> => {
    try {
      const viewData = req.body;

      const view = await this.viewService.createDeploymentView(viewData);

      res.status(201).json({
        success: true,
        message: 'Deployment view created successfully',
        data: view,
      });
    } catch (error: any) {
      console.error('Error in createDeploymentView:', error);
      
      if (error.message.includes('already exists')) {
        res.status(409).json({
          success: false,
          message: error.message,
        });
      } else if (error.message.includes('should not be provided')) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to create deployment view',
          error: error.message,
        });
      }
    }
  };

  /**
   * POST /api/views/:id/elements
   * Add elements to logical view
   */
  addElementsToView = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { elementAliases } = req.body;

      if (!elementAliases || !Array.isArray(elementAliases)) {
        res.status(400).json({
          success: false,
          message: 'elementAliases must be an array',
        });
        return;
      }

      if (elementAliases.length === 0) {
        res.status(400).json({
          success: false,
          message: 'elementAliases array cannot be empty',
        });
        return;
      }

      const view = await this.viewService.addElementsToView(id, elementAliases);

      res.status(200).json({
        success: true,
        message: `Added ${elementAliases.length} element(s) to view`,
        data: view,
      });
    } catch (error: any) {
      console.error('Error in addElementsToView:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else if (error.message.includes('only add elements to logical views')) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to add elements to view',
          error: error.message,
        });
      }
    }
  };

  /**
   * DELETE /api/views/:id/elements/:elementAlias
   * Remove element from logical view
   */
  removeElementFromView = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, elementAlias } = req.params;

      const view = await this.viewService.removeElementFromView(id, elementAlias);

      res.status(200).json({
        success: true,
        message: `Removed element '${elementAlias}' from view`,
        data: view,
      });
    } catch (error: any) {
      console.error('Error in removeElementFromView:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else if (error.message.includes('only remove elements from logical views')) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to remove element from view',
          error: error.message,
        });
      }
    }
  };

  /**
   * POST /api/views/:id/deployment-nodes
   * Add deployment nodes to deployment view
   */
  addDeploymentNodesToView = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { deploymentNodeAliases } = req.body;

      if (!deploymentNodeAliases || !Array.isArray(deploymentNodeAliases)) {
        res.status(400).json({
          success: false,
          message: 'deploymentNodeAliases must be an array',
        });
        return;
      }

      if (deploymentNodeAliases.length === 0) {
        res.status(400).json({
          success: false,
          message: 'deploymentNodeAliases array cannot be empty',
        });
        return;
      }

      const view = await this.viewService.addDeploymentNodesToView(id, deploymentNodeAliases);

      res.status(200).json({
        success: true,
        message: `Added ${deploymentNodeAliases.length} deployment node(s) to view`,
        data: view,
      });
    } catch (error: any) {
      console.error('Error in addDeploymentNodesToView:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else if (error.message.includes('only add deployment nodes to deployment views')) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to add deployment nodes to view',
          error: error.message,
        });
      }
    }
  };

  /**
   * DELETE /api/views/:id/deployment-nodes/:nodeAlias
   * Remove deployment node from deployment view
   */
  removeDeploymentNodeFromView = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, nodeAlias } = req.params;

      const view = await this.viewService.removeDeploymentNodeFromView(id, nodeAlias);

      res.status(200).json({
        success: true,
        message: `Removed deployment node '${nodeAlias}' from view`,
        data: view,
      });
    } catch (error: any) {
      console.error('Error in removeDeploymentNodeFromView:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else if (error.message.includes('only remove deployment nodes from deployment views')) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to remove deployment node from view',
          error: error.message,
        });
      }
    }
  };
}
