import { Request, Response } from 'express';
import { AppDataSource } from '../config/database';
import { LikeC4Specification } from '../entities/LikeC4Specification';
import { LikeC4SpecificationService } from '../services/LikeC4SpecificationService';
import { C4LikeC4SpecificationService } from '../services/C4LikeC4SpecificationService';
import { SpecificationType } from '../types';

export class LikeC4SpecificationController {
  private specService: LikeC4SpecificationService;
  private c4SpecService: C4LikeC4SpecificationService;

  constructor() {
    const specRepo = AppDataSource.getRepository(LikeC4Specification);
    this.specService = new LikeC4SpecificationService(specRepo);
    this.c4SpecService = new C4LikeC4SpecificationService(specRepo);
  }

  /**
   * GET /api/likec4-configs/specifications
   * Get all specifications with optional filters
   */
  getAll = async (req: Request, res: Response): Promise<void> => {
    try {
      const { specType, isActive } = req.query;

      const filters: any = {};
      if (specType) filters.specType = specType as SpecificationType;
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      const specs = await this.specService.findAll(filters);

      res.status(200).json({
        success: true,
        data: specs,
        count: specs.length,
      });
    } catch (error: any) {
      console.error('Error in getAll:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch specifications',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/likec4-configs/specifications/grouped
   * Get specifications grouped by type
   */
  getGrouped = async (req: Request, res: Response): Promise<void> => {
    try {
      const grouped = await this.specService.findGroupedByType();

      res.status(200).json({
        success: true,
        data: grouped,
      });
    } catch (error: any) {
      console.error('Error in getGrouped:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch grouped specifications',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/likec4-configs/specifications/:id
   * Get specification by ID
   */
  getById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const spec = await this.specService.findById(id);

      if (!spec) {
        res.status(404).json({
          success: false,
          message: `Specification with id '${id}' not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: spec,
      });
    } catch (error: any) {
      console.error('Error in getById:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch specification',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/likec4-configs/specifications
   * Create new specification
   */
  create = async (req: Request, res: Response): Promise<void> => {
    try {
      const dto = req.body;

      const result = await this.specService.create(dto);

      if (!result.success) {
        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: result.validation?.errors,
        });
        return;
      }

      res.status(201).json({
        success: true,
        message: 'Specification created successfully',
        data: result.data,
      });
    } catch (error: any) {
      console.error('Error in create:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create specification',
        error: error.message,
      });
    }
  };

  /**
   * PUT /api/likec4-configs/specifications/:id
   * Update specification
   */
  update = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const dto = req.body;

      const result = await this.specService.update(id, dto);

      if (!result.success) {
        const status = result.validation?.errors.some(e => e.includes('not found')) ? 404 : 400;
        res.status(status).json({
          success: false,
          message: 'Update failed',
          errors: result.validation?.errors,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Specification updated successfully',
        data: result.data,
      });
    } catch (error: any) {
      console.error('Error in update:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update specification',
        error: error.message,
      });
    }
  };

  /**
   * DELETE /api/likec4-configs/specifications/:id
   * Delete specification (soft delete by default)
   */
  delete = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { hard } = req.query;

      const result = await this.specService.delete(id, hard === 'true');

      if (!result.success) {
        res.status(404).json({
          success: false,
          message: result.message,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      console.error('Error in delete:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete specification',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/likec4-configs/specifications/bulk
   * Bulk create specifications
   */
  bulkCreate = async (req: Request, res: Response): Promise<void> => {
    try {
      const dtos = req.body;

      if (!Array.isArray(dtos)) {
        res.status(400).json({
          success: false,
          message: 'Request body must be an array of specifications',
        });
        return;
      }

      const result = await this.specService.bulkCreate(dtos);

      res.status(result.success ? 201 : 207).json({
        success: result.success,
        message: `Created ${result.created} out of ${dtos.length} specifications`,
        created: result.created,
        errors: result.errors,
      });
    } catch (error: any) {
      console.error('Error in bulkCreate:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to bulk create specifications',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/likec4-configs/specifications/generate
   * Generate shared/specs.c4 file from database
   */
  generateFile = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await this.c4SpecService.writeSpecificationFile();

      if (!result.success) {
        res.status(500).json({
          success: false,
          message: 'Failed to generate specs.c4 file',
          error: result.error,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'specs.c4 file generated successfully',
        filePath: result.filePath,
      });
    } catch (error: any) {
      console.error('Error in generateFile:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to generate specs.c4 file',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/likec4-configs/specifications/preview
   * Preview specs.c4 content without writing file
   */
  previewFile = async (req: Request, res: Response): Promise<void> => {
    try {
      const content = await this.c4SpecService.previewSpecificationFile();

      res.status(200).json({
        success: true,
        content,
      });
    } catch (error: any) {
      console.error('Error in previewFile:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to preview specs.c4 file',
        error: error.message,
      });
    }
  };

  /**
   * POST /api/likec4-configs/specifications/test-dsl
   * Test DSL content generation from database - returns plain text
   */
  testDslContent = async (req: Request, res: Response): Promise<void> => {
    try {
      // Generate DSL content
      const content = await this.c4SpecService.previewSpecificationFile();

      // Return plain text
      res.status(200)
        .set('Content-Type', 'text/plain; charset=utf-8')
        .send(content);
    } catch (error: any) {
      console.error('Error in testDslContent:', error);
      res.status(500)
        .set('Content-Type', 'text/plain; charset=utf-8')
        .send(`Error: ${error.message}`);
    }
  };
}
