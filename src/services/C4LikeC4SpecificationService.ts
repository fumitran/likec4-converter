import { Repository } from 'typeorm';
import { LikeC4Specification } from '../entities/LikeC4Specification';
import { SpecificationType } from '../types';
import * as fs from 'fs';
import * as path from 'path';
import { ExcelSpecData } from './ExcelReaderService';

/**
 * Service to generate shared/specs.c4 file from database
 */
export class C4LikeC4SpecificationService {
  constructor(private specRepository: Repository<LikeC4Specification>) {}

  /**
   * Generate specs.c4 content from database
   */
  async generateSpecificationFile(): Promise<string> {
    const specs = await this.specRepository.find({
      where: { isActive: true },
      order: {
        specType: 'ASC',
        displayOrder: 'ASC',
        name: 'ASC',
      },
    });

    return this.buildSpecificationContent(specs);
  }

  /**
   * Write specs.c4 from in-memory Excel spec data (no DB access)
   */
  async writeSpecificationFileFromData(
    specs: ExcelSpecData[],
    outputPath?: string
  ): Promise<{ success: boolean; filePath?: string; error?: string }> {
    try {
      const content = this.buildSpecificationContent(specs as unknown as LikeC4Specification[]);
      const basePath = outputPath || process.env.C4_OUTPUT_PATH || './Likec4Mono';
      const dirPath = path.join(basePath, 'shared');
      const filePath = path.join(dirPath, 'specs.c4');

      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }

      fs.writeFileSync(filePath, content, 'utf-8');
      return { success: true, filePath };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Build the specs.c4 file content
   */
  private buildSpecificationContent(specs: LikeC4Specification[]): string {
    const lines: string[] = [];

    lines.push('specification {');

    // Group by type
    const elements = specs.filter(s => s.specType === SpecificationType.ELEMENT);
    const deploymentNodes = specs.filter(s => s.specType === SpecificationType.DEPLOYMENT_NODE);
    const relationships = specs.filter(s => s.specType === SpecificationType.RELATIONSHIP);
    const tags = specs.filter(s => s.specType === SpecificationType.TAG);

    // Generate elements
    if (elements.length > 0) {
      elements.forEach((el, index) => {
        lines.push(this.generateElementBlock(el));
        if (index < elements.length - 1) lines.push('');
      });
      lines.push('');
    }

    // Generate deployment nodes
    if (deploymentNodes.length > 0) {
      deploymentNodes.forEach((node, index) => {
        lines.push(this.generateDeploymentNodeBlock(node));
        if (index < deploymentNodes.length - 1) lines.push('');
      });
      lines.push('');
    }

    // Generate relationships
    if (relationships.length > 0) {
      relationships.forEach(rel => {
        lines.push(this.generateRelationshipBlock(rel));
      });
      lines.push('');
    }

    // Generate tags
    if (tags.length > 0) {
      tags.forEach(tag => {
        lines.push(`    tag ${tag.name}`);
      });
    }

    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Generate element block
   */
  private generateElementBlock(element: LikeC4Specification): string {
    const lines: string[] = [];

    lines.push(`    element ${element.name} {`);

    // Add description if exists
    if (element.description) {
      lines.push(`        // ${element.description}`);
    }

    // Add style if exists
    if (element.style && Object.keys(element.style).length > 0) {
      lines.push('        style {');

      if (element.style.color) {
        lines.push(`            color ${element.style.color}`);
      }
      if (element.style.shape) {
        lines.push(`            shape: ${element.style.shape}`);
      }
      if (element.style.icon) {
        lines.push(`            icon ${element.style.icon}`);
      }

      lines.push('        }');
    }

    lines.push('    }');

    return lines.join('\n');
  }

  /**
   * Generate deployment node block
   */
  private generateDeploymentNodeBlock(node: LikeC4Specification): string {
    const lines: string[] = [];

    lines.push(`    deploymentNode ${node.name} {`);

    // Add description if exists
    if (node.description) {
      lines.push(`        // ${node.description}`);
    }

    // Add properties (notation, technology)
    if (node.properties.notation) {
      lines.push(`        notation '${this.escapeString(node.properties.notation)}'`);
    }
    if (node.properties.technology) {
      lines.push(`        technology '${this.escapeString(node.properties.technology)}'`);
    }

    // Add style if exists
    if (node.style && Object.keys(node.style).length > 0) {
      lines.push('        style {');

      if (node.style.color) {
        lines.push(`            color ${node.style.color}`);
      }
      if (node.style.icon) {
        lines.push(`            icon ${node.style.icon}`);
      }
      if (node.style.multiple !== undefined) {
        lines.push(`            multiple ${node.style.multiple}`);
      }

      lines.push('        }');
    }

    lines.push('    }');

    return lines.join('\n');
  }

  /**
   * Generate relationship block
   */
  private generateRelationshipBlock(rel: LikeC4Specification): string {
    const lines: string[] = [];

    lines.push(`    relationship ${rel.name} {`);

    if (rel.description) {
      lines.push(`        // ${rel.description}`);
    }

    // Relationships typically don't have much content
    // but can have properties
    if (rel.properties && Object.keys(rel.properties).length > 0) {
      Object.entries(rel.properties).forEach(([key, value]) => {
        lines.push(`        ${key} ${JSON.stringify(value)}`);
      });
    }

    lines.push('    }');

    return lines.join('\n');
  }

  /**
   * Escape special characters in strings
   */
  private escapeString(str: string): string {
    return str.replace(/'/g, "\\'").replace(/\n/g, '\\n');
  }

  /**
   * Write specs.c4 file to disk
   */
  async writeSpecificationFile(outputPath?: string): Promise<{
    success: boolean;
    filePath?: string;
    error?: string;
  }> {
    try {
      const content = await this.generateSpecificationFile();
      
      const basePath = outputPath || process.env.C4_OUTPUT_PATH || './Likec4Mono';
      const dirPath = path.join(basePath, 'shared');
      const filePath = path.join(dirPath, 'specs.c4');

      // Create directory if it doesn't exist
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }

      // Write file
      fs.writeFileSync(filePath, content, 'utf-8');

      return {
        success: true,
        filePath,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Preview specification file without writing
   */
  async previewSpecificationFile(): Promise<string> {
    return this.generateSpecificationFile();
  }
}
