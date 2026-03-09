import { Request, Response } from 'express';
import { C4ConverterService } from '../services/C4ConverterService';

export class ConverterController {
  private converterService: C4ConverterService;

  constructor() {
    this.converterService = new C4ConverterService();
  }

  /**
   * POST /api/convert/:systemCode
   * Convert a system from database to C4 files
   * Query params:
   *   - generateSpecs: true/false (default: false) - also generate shared/specs.c4
   */
  convertSystem = async (req: Request, res: Response): Promise<void> => {
    try {
      const { systemCode } = req.params;
      const { generateSpecs } = req.query;

      if (!systemCode) {
        res.status(400).json({
          success: false,
          message: 'System code is required',
        });
        return;
      }

      // Validate system exists
      const exists = await this.converterService.validateSystem(systemCode);
      if (!exists) {
        res.status(404).json({
          success: false,
          message: `System with code '${systemCode}' not found`,
        });
        return;
      }

      // Convert system
      const result = await this.converterService.convertSystem(systemCode, {
        generateSpecs: generateSpecs === 'true',
      });

      res.status(200).json({
        success: true,
        message: `Successfully converted system '${systemCode}'`,
        data: {
          systemCode,
          files: result,
        },
      });
    } catch (error: any) {
      console.error('Error in convertSystem:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to convert system',
        error: error.message,
      });
    }
  };

  /**
   * GET /api/health
   * Health check endpoint
   */
  healthCheck = async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({
      success: true,
      message: 'LikeC4 Converter API is running',
      timestamp: new Date().toISOString(),
    });
  };
}
