import { Repository } from 'typeorm';
import { Element } from '../entities/Element';
import { ElementType } from '../types';
import { C4Formatter } from '../utils/c4Formatter';
import { DslFormatter } from '../utils/dslFormatter';
import { ExcelElement } from './ExcelReaderService';

/**
 * Service to generate .model.c4 files
 * Contains only element definitions (systems, containers, databases, etc.)
 */
export class C4ModelService {
  constructor(private elementRepository: Repository<Element>) {}

  /**
   * Generate .model.c4 content for a system (reads from DB)
   */
  async generateModelFile(systemAlias: string): Promise<string> {
    // Find the system element by alias
    const system = await this.elementRepository.findOne({
      where: { alias: systemAlias, type: ElementType.SYSTEM },
    });

    if (!system) {
      throw new Error(`System with alias '${systemAlias}' not found`);
    }

    // Find all child containers of this system
    const containers = await this.elementRepository.find({
      where: { parent_alias: system.alias },
      order: { nameDisplay: 'ASC' },
    });

    return this.buildModelContent(system, containers);
  }

  /**
   * Generate .model.c4 content from in-memory Excel data (no DB access)
   */
  generateModelFileFromData(system: ExcelElement, containers: ExcelElement[]): string {
    return this.buildModelContent(system as unknown as Element, containers as unknown as Element[]);
  }

  /**
   * Build the .model.c4 file content
   */
  private buildModelContent(system: Element, containers: Element[]): string {
    const lines: string[] = [];

    // Add header comment with timestamp
    const header = DslFormatter.generateFileHeader('model', system.code || 'unknown');
    lines.push(header);

    lines.push('model {');
    
    // System definition
    lines.push(this.generateSystemBlock(system, containers));
    
    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Generate system block with all containers
   */
  private generateSystemBlock(system: Element, containers: Element[]): string {
    const lines: string[] = [];
    const systemVar = `${system.alias}`;

    lines.push(`    ${systemVar} = system "${system.nameDisplay}" {`);

    // Add system description if exists
    if (system.description) {
      const escapedDesc = C4Formatter.escapeString(system.description);
      lines.push(`        description "${escapedDesc}"`);
      lines.push('');
    }

    // Add all containers
    for (const container of containers) {
      lines.push(this.generateContainerBlock(container));
      lines.push('');
    }

    lines.push('    }');

    return lines.join('\n');
  }

  /**
   * Generate a single container block
   */
  private generateContainerBlock(element: Element): string {
    const lines: string[] = [];
    const containerVar = element.alias;
    const elementKind = this.getElementKind(element.type);

    lines.push(`        ${containerVar} = ${elementKind} "${element.nameDisplay}" {`);

    // Add description
    if (element.description) {
      const escapedDesc = C4Formatter.escapeString(element.description);
      lines.push(`            description "${escapedDesc}"`);
    }

    // Add tags
    if (element.tags && element.tags.length > 0) {
      const tagsStr = element.tags.map(t => `#${t}`).join(' ');
      lines.push(`            ${tagsStr}`);
    }

    lines.push('        }');

    return lines.join('\n');
  }

  /**
   * Get C4 element kind from ElementType
   */
  private getElementKind(type: ElementType): string {
    switch (type) {
      case ElementType.CONTAINER:
        return 'container';
      case ElementType.DATABASE:
        return 'database';
      case ElementType.COMPONENT:
        return 'component';
      case ElementType.ACTOR:
        return 'actor';
      case ElementType.GATEWAY:
        return 'gateway';
      default:
        return 'container';
    }
  }

  // /**
  //  * Generate container variable name with priority:
  //  * 1. Use alias if available
  //  * 2. Use code if available
  //  * 3. Generate from nameDisplay (convert to snake_case)
  //  * 4. Fallback to sanitized id
  //  */
  // private generateContainerVariable(element: Element): string {
  //   const prefix = this.getVariablePrefix(element.type);
    
  //   // Priority 1: Use alias if available
  //   if (element.alias) {
  //     return `${prefix}_${this.sanitizeIdentifier(element.alias)}`;
  //   }
    
  //   // Priority 2: Use code if available
  //   if (element.code) {
  //     return `${prefix}_${this.sanitizeIdentifier(element.code)}`;
  //   }
    
  //   // Priority 3: Generate from nameDisplay (convert to readable format)
  //   if (element.nameDisplay) {
  //     const readableName = this.convertToSnakeCase(element.nameDisplay);
  //     return `${prefix}_${readableName}`;
  //   }
    
  //   // Priority 4: Fallback to id (least readable)
  //   return `${prefix}_${this.sanitizeIdentifier(element.id)}`;
  // }

  /**
   * Get variable prefix based on element type
   */
  private getVariablePrefix(type: ElementType): string {
    switch (type) {
      case ElementType.DATABASE:
        return 'db';
      case ElementType.ACTOR:
        return 'actor';
      default:
        return 'c';
    }
  }

  /**
   * Convert string to snake_case for better readability
   * Examples:
   *   "BPM Individual Origin" -> "bpm_individual_origin"
   *   "ms-integration-bpm-khcn" -> "ms_integration_bpm_khcn"
   *   "ms002-bpmdn-integration" -> "ms002_bpmdn_integration"
   */
  private convertToSnakeCase(str: string): string {
    return str
      .trim()
      .toLowerCase()
      // Replace spaces, hyphens, dots with underscore
      .replace(/[\s\-\.]+/g, '_')
      // Remove special characters except underscore and alphanumeric
      .replace(/[^a-z0-9_]/g, '')
      // Remove multiple underscores
      .replace(/_+/g, '_')
      // Remove leading/trailing underscores
      .replace(/^_+|_+$/g, '');
  }

  /**
   * Sanitize element ID to be a valid C4 identifier
   * Keep only alphanumeric and underscore
   */
  private sanitizeIdentifier(id: string): string {
    return id.replace(/[^a-zA-Z0-9_]/g, '_');
  }
}
