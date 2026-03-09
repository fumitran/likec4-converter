import { Repository } from 'typeorm';
import { Element } from '../entities/Element';
import { ElementType } from '../types';
import { C4Formatter } from '../utils/c4Formatter';
import { DslFormatter } from '../utils/dslFormatter';

/**
 * Service to generate DSL content for elements
 * Similar to C4ModelService but focused on DSL generation only
 */
export class C4ElementDslService {
  constructor(private elementRepository: Repository<Element>) {}

  /**
   * Generate DSL content for a system and its elements
   */
  async generateDslContent(systemAlias: string): Promise<string> {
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

    return this.buildDslContent(system, containers);
  }

  /**
   * Build the DSL content
   */
  private buildDslContent(system: Element, containers: Element[]): string {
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
    const systemVar = `s_${system.code}`;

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
    const containerVar = this.generateContainerVariable(element);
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
   * Map ElementType to C4 element kind
   */
  private getElementKind(type: ElementType): string {
    switch (type) {
      case ElementType.CONTAINER:
        return 'container';
      case ElementType.COMPONENT:
        return 'component';
      case ElementType.DATABASE:
        return 'container'; // Database is represented as container with tag
      case ElementType.ACTOR:
        return 'actor';
      case ElementType.GATEWAY:
        return 'container'; // Gateway is represented as container
      default:
        return 'container';
    }
  }

  /**
   * Generate container variable name with priority:
   * 1. Use alias if available
   * 2. Use code if available
   * 3. Generate from nameDisplay (convert to snake_case)
   * 4. Fallback to sanitized id
   */
  private generateContainerVariable(element: Element): string {
    const prefix = this.getVariablePrefix(element.type);
    
    // Priority 1: Use alias if available
    if (element.alias) {
      return `${prefix}_${this.sanitizeIdentifier(element.alias)}`;
    }
    
    // Priority 2: Use code if available
    if (element.code) {
      return `${prefix}_${this.sanitizeIdentifier(element.code)}`;
    }
    
    // Priority 3: Generate from nameDisplay (convert to readable format)
    if (element.nameDisplay) {
      const readableName = this.convertToSnakeCase(element.nameDisplay);
      return `${prefix}_${readableName}`;
    }
    
    // Priority 4: Fallback to id (least readable)
    return `${prefix}_${this.sanitizeIdentifier(element.id)}`;
  }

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
   * Sanitize identifier for variable names
   * Keep only alphanumeric and underscore
   */
  private sanitizeIdentifier(id: string): string {
    return id.replace(/[^a-zA-Z0-9_]/g, '_');
  }
}
