import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { Relationship } from '../entities/Relationship';
import { Element } from '../entities/Element';
import { RelationshipService } from '../services/RelationshipService';

export class RelationshipController {
  private relationshipService: RelationshipService;

  constructor() {
    const relationshipRepo = AppDataSource.getRepository(Relationship);
    const elementRepo = AppDataSource.getRepository(Element);
    this.relationshipService = new RelationshipService(relationshipRepo, elementRepo);
  }

  /**
   * GET /api/relationships
   * Get all relationships with optional filters
   */
  getAll = async (req: Request, res: Response): Promise<void> => {
    try {
      const { sourceAlias, targetAlias, type, status, sourceSystemAlias } = req.query;

      let relationships: Relationship[];

      if (sourceSystemAlias) {
        relationships = await this.relationshipService.getRelationshipsBySourceSystemAlias(
          sourceSystemAlias as string
        );
      } else if (sourceAlias || targetAlias) {
        relationships = await this.relationshipService.getRelationshipsBySourceAndTarget(
          sourceAlias as string | undefined,
          targetAlias as string | undefined
        );
      } else if (type) {
        relationships = await this.relationshipService.getRelationshipsByType(
          type as string
        );
      } else if (status) {
        relationships = await this.relationshipService.getRelationshipsByStatus(
          status as string
        );
      } else {
        relationships = await this.relationshipService.getAllRelationships();
      }

      res.status(200).json({
        success: true,
        data: relationships,
        count: relationships.length,
      });
    } catch (error: any) {
      console.error('Error in getAll:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch relationships',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/relationships/grouped
   * Get relationships grouped by source
   */
  getGrouped = async (req: Request, res: Response): Promise<void> => {
    try {
      const grouped = await this.relationshipService.getGroupedRelationships();

      res.status(200).json({
        success: true,
        data: grouped,
      });
    } catch (error: any) {
      console.error('Error in getGrouped:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch grouped relationships',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/relationships/:id
   * Get relationship by ID
   */
  getById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const relationship = await this.relationshipService.getRelationshipById(id);

      if (!relationship) {
        res.status(404).json({
          success: false,
          message: `Relationship with id '${id}' not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: relationship,
      });
    } catch (error: any) {
      console.error('Error in getById:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch relationship',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/relationships/source/:alias
   * Get all relationships from a source element
   */
  getBySource = async (req: Request, res: Response): Promise<void> => {
    try {
      const { alias } = req.params;
      const relationships = await this.relationshipService.getRelationshipsBySource(alias);

      res.status(200).json({
        success: true,
        data: relationships,
        count: relationships.length,
      });
    } catch (error: any) {
      console.error('Error in getBySource:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch relationships',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/relationships/target/:alias
   * Get all relationships to a target element
   */
  getByTarget = async (req: Request, res: Response): Promise<void> => {
    try {
      const { alias } = req.params;
      const relationships = await this.relationshipService.getRelationshipsByTarget(alias);

      res.status(200).json({
        success: true,
        data: relationships,
        count: relationships.length,
      });
    } catch (error: any) {
      console.error('Error in getByTarget:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch relationships',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/relationships
   * Create new relationship
   */
  create = async (req: Request, res: Response): Promise<void> => {
    try {
      const relationshipData = req.body;

      // Validate
      const errors = this.relationshipService.validateRelationship(relationshipData);
      if (errors.length > 0) {
        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors,
        });
        return;
      }

      const relationship = await this.relationshipService.createRelationship(
        relationshipData
      );

      res.status(201).json({
        success: true,
        message: 'Relationship created successfully',
        data: relationship,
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
          message: 'Failed to create relationship',
          error: error.message,
        });
      }
    }
  };

  /**
   * POST /api/relationships/bulk
   * Bulk create relationships
   */
  bulkCreate = async (req: Request, res: Response): Promise<void> => {
    try {
      const relationshipsData = req.body;

      if (!Array.isArray(relationshipsData)) {
        res.status(400).json({
          success: false,
          message: 'Request body must be an array of relationships',
        });
        return;
      }

      const result = await this.relationshipService.bulkCreateRelationships(
        relationshipsData
      );

      const statusCode =
        result.created.length > 0
          ? result.errors.length > 0
            ? 207
            : 201
          : 400;

      res.status(statusCode).json({
        success: result.errors.length === 0,
        message: `Created ${result.created.length} out of ${relationshipsData.length} relationships`,
        created: result.created,
        createdCount: result.created.length,
        errors: result.errors,
        errorCount: result.errors.length,
      });
    } catch (error: any) {
      console.error('Error in bulkCreate:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to bulk create relationships',
        error: error.message,
      });
    }
  };

  /**
   * PUT /api/relationships/:id
   * Update relationship
   */
  update = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updateData = req.body;

      const relationship = await this.relationshipService.updateRelationship(
        id,
        updateData
      );

      if (!relationship) {
        res.status(404).json({
          success: false,
          message: `Relationship with id '${id}' not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Relationship updated successfully',
        data: relationship,
      });
    } catch (error: any) {
      console.error('Error in update:', error);

      if (error.message.includes('already exists') ||
          error.message.includes('not found')) {
        res.status(409).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to update relationship',
          error: error.message,
        });
      }
    }
  };

  /**
   * DELETE /api/relationships/:id
   * Delete relationship
   */
  delete = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const deleted = await this.relationshipService.deleteRelationship(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          message: `Relationship with id '${id}' not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Relationship deleted successfully',
      });
    } catch (error: any) {
      console.error('Error in delete:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete relationship',
        error: error.message,
      });
    }
  };
}
