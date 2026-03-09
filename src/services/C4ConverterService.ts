import { AppDataSource } from '../config/database';
import { Element } from '../entities/Element';
import { Relationship } from '../entities/Relationship';
import { DeploymentNode } from '../entities/DeploymentNode';
import { LikeC4Specification } from '../entities/LikeC4Specification';
import { LikeC4View } from '../entities/LikeC4View';
import { C4ModelService } from './C4ModelService';
import { C4LogicalService } from './C4LogicalService';
import { C4DeploymentService } from './C4DeploymentService';
import { C4LikeC4SpecificationService } from './C4LikeC4SpecificationService';
import { FileWriter } from '../utils/fileWriter';

/**
 * Main converter service that orchestrates all C4 generation services
 */
export class C4ConverterService {
  private modelService: C4ModelService;
  private logicalService: C4LogicalService;
  private deploymentService: C4DeploymentService;
  private specService: C4LikeC4SpecificationService;
  private fileWriter: FileWriter;

  constructor() {
    const elementRepo = AppDataSource.getRepository(Element);
    const relationshipRepo = AppDataSource.getRepository(Relationship);
    const deploymentNodeRepo = AppDataSource.getRepository(DeploymentNode);
    const specRepo = AppDataSource.getRepository(LikeC4Specification);
    const viewRepo = AppDataSource.getRepository(LikeC4View);

    this.modelService = new C4ModelService(elementRepo);
    this.logicalService = new C4LogicalService(elementRepo, relationshipRepo, viewRepo);
    this.deploymentService = new C4DeploymentService(elementRepo, relationshipRepo, deploymentNodeRepo, viewRepo);
    this.specService = new C4LikeC4SpecificationService(specRepo);
    this.fileWriter = new FileWriter();
  }

  /**
   * Convert a system from database to C4 files
   * Generates 3 files: .model.c4, .logical.c4, .deployment.c4
   * Also generates shared/specs.c4 if needed
   */
  async convertSystem(systemCode: string, options?: {
    generateSpecs?: boolean;
  }): Promise<{
    modelFile: string;
    logicalFile: string;
    deploymentFile: string;
    specsFile?: string;
  }> {
    try {
      console.log(`Converting system: ${systemCode}`);

      // Find system to get alias
      const elementRepo = AppDataSource.getRepository(Element);
      const system = await elementRepo.findOne({
        where: { code: systemCode },
      });

      if (!system || !system.alias) {
        throw new Error(`System with code '${systemCode}' not found or has no alias`);
      }

      const systemAlias = system.alias;

      // Generate shared specs.c4 if requested
      let specsFile: string | undefined;
      if (options?.generateSpecs) {
        console.log('Generating shared/specs.c4...');
        const specsResult = await this.specService.writeSpecificationFile();
        if (specsResult.success) {
          specsFile = 'shared/specs.c4';
          console.log('specs.c4 generated successfully');
        } else {
          console.warn('Failed to generate specs.c4:', specsResult.error);
        }
      }

      // Generate model file
      console.log('Generating ._a.model.c4...');
      const modelContent = await this.modelService.generateModelFile(systemAlias);
      await this.fileWriter.writeModelFile(systemCode, modelContent);
      const modelFile = `s_${systemCode}/${systemCode}._a.model.c4`;

      // Generate logical file
      console.log('Generating ._c.logical.c4...');
      const logicalContent = await this.logicalService.generateLogicalFile(systemAlias);
      await this.fileWriter.writeLogicalFile(systemCode, logicalContent);
      const logicalFile = `s_${systemCode}/${systemCode}._c.logical.c4`;

      // Generate deployment file
      console.log('Generating ._e.deployment.c4...');
      const deploymentContent = await this.deploymentService.generateDeploymentFile(systemAlias);
      await this.fileWriter.writeDeploymentFile(systemCode, deploymentContent);
      const deploymentFile = `s_${systemCode}/${systemCode}._e.deployment.c4`;

      console.log(`Successfully converted system: ${systemCode}`);

      return {
        modelFile,
        logicalFile,
        deploymentFile,
        ...(specsFile && { specsFile }),
      };
    } catch (error) {
      console.error(`Error converting system ${systemCode}:`, error);
      throw error;
    }
  }

  /**
   * Validate that system exists before conversion
   */
  async validateSystem(systemCode: string): Promise<boolean> {
    const elementRepo = AppDataSource.getRepository(Element);
    const system = await elementRepo.findOne({
      where: { code: systemCode },
    });
    return !!system;
  }
}
