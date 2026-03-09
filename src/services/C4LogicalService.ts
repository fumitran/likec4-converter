import { Repository } from 'typeorm';
import { Element } from '../entities/Element';
import { Relationship } from '../entities/Relationship';
import { LikeC4View } from '../entities/LikeC4View';
import { ElementType } from '../types';
import { C4Formatter } from '../utils/c4Formatter';
import { DslFormatter } from '../utils/dslFormatter';
import { ExcelElement, ExcelRelationship, ExcelView } from './ExcelReaderService';

/**
 * Service to generate .logical.c4 files
 * Contains logical relationships and logical views
 */
export class C4LogicalService {
  private elementIdMap: Map<string, string> = new Map();

  constructor(
    private elementRepository: Repository<Element>,
    private relationshipRepository: Repository<Relationship>,
    private viewRepository?: Repository<LikeC4View>
  ) {}

  /**
   * Generate .logical.c4 content for a system (model only, no views)
   */
  async generateLogicalFile(systemAlias: string): Promise<string> {
    // Find the system
    const system = await this.elementRepository.findOne({
      where: { alias: systemAlias, type: ElementType.SYSTEM },
    });

    if (!system) {
      throw new Error(`System with alias '${systemAlias}' not found`);
    }

    // Find all containers of this system
    const containers = await this.elementRepository.find({
      where: { parent_alias: system.alias },
    });

    const containerIds = containers.map(c => c.id);

    // Find all logical relationships where source is one of the containers
    const relationships = await this.relationshipRepository
      .createQueryBuilder('rel')
      .leftJoinAndSelect('rel.source', 'source')
      .leftJoinAndSelect('rel.target', 'target')
      .leftJoinAndSelect('target.parent', 'targetParent')
      .where('source.id IN (:...containerIds)', { containerIds })
      .andWhere('rel.status = :status', { status: 'active' })
      .getMany();

    // Build element ID to identifier map for better readability
    this.buildElementIdentifierMap(containers, relationships);

    return this.buildLogicalContent(system, relationships);
  }

  /**
   * Generate .logical_view.c4 content for a system (views only)
   */
  async generateLogicalViewFile(systemAlias: string): Promise<string> {
    // Find the system
    const system = await this.elementRepository.findOne({
      where: { alias: systemAlias, type: ElementType.SYSTEM },
    });

    if (!system) {
      throw new Error(`System with alias '${systemAlias}' not found`);
    }

    // Get views from database if viewRepository is available
    let views: LikeC4View[] = [];
    if (this.viewRepository && system.alias) {
      views = await this.viewRepository.find({
        where: {
          systemAlias: system.alias,
          viewType: 'logical',
          isActive: true,
        },
        order: {
          displayOrder: 'ASC',
          viewName: 'ASC',
        },
      });
    }

    return await this.buildLogicalViewContent(system, views);
  }

  /**
   * Generate .logical.c4 content from in-memory Excel data (no DB access)
   */
  generateLogicalFileFromData(
    system: ExcelElement,
    containers: ExcelElement[],
    relationships: ExcelRelationship[]
  ): string {
    this.buildElementIdentifierMap(
      containers as unknown as Element[],
      relationships as unknown as Relationship[]
    );
    return this.buildLogicalContent(
      system as unknown as Element,
      relationships as unknown as Relationship[]
    );
  }

  /**
   * Generate .logical_view.c4 content from in-memory Excel data (no DB access)
   */
  async generateLogicalViewFileFromData(
    system: ExcelElement,
    containers: ExcelElement[],
    views: ExcelView[]
  ): Promise<string> {
    return this.buildLogicalViewContentFromData(system as unknown as Element, views);
  }

  /**
   * Build the .logical_view.c4 file content using in-memory view data.
   * Resolves element paths from the provided containers list instead of querying DB.
   */
  private async buildLogicalViewContentFromData(
    system: Element,
    views: ExcelView[]
  ): Promise<string> {
    const lines: string[] = [];

    const header = DslFormatter.generateFileHeader('logical_view', system.code || 'unknown');
    lines.push(header);
    lines.push('views {');

    if (views.length > 0) {
      for (let index = 0; index < views.length; index++) {
        const view = views[index];
        lines.push('    ');
        const viewContent = this.generateViewFromExcelConfig(view);
        lines.push(viewContent);
        if (index < views.length - 1) {
          lines.push('');
        }
      }
    } else {
      lines.push('    ');
      lines.push(`    // No views configured for system '${system.code}'`);
      lines.push('    // Please add a "View" sheet to the Excel file to configure views');
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Generate a single logical view block from ExcelView config (no DB queries)
   */
  private generateViewFromExcelConfig(view: ExcelView): string {
    const lines: string[] = [];

    lines.push(`    view of ${view.rootElementAlias} {`);
    lines.push(`        title '${C4Formatter.escapeString(view.title)}'`);
    lines.push('        include ');

    if (view.includeElements && view.includeElements.length > 0) {
      view.includeElements.forEach(alias => {
        lines.push(`            ${alias},`);
      });
    }

    lines.push('            ');
    lines.push('        exclude * <-> * where ');
    lines.push('            tag = #relationship_kind_deployment');

    if (view.autoLayout) {
      lines.push(`    \tautoLayout ${view.autoLayout}`);
    }

    lines.push('\t}');
    return lines.join('\n');
  }

  /**
   * Build the .logical.c4 file content (model only, no views)
   */
  private buildLogicalContent(
    system: Element,
    relationships: Relationship[]
  ): string {
    const lines: string[] = [];

    // Add header comment with timestamp
    const header = DslFormatter.generateFileHeader('logical', system.code || 'unknown');
    lines.push(header);

    lines.push('model {');
    lines.push(`    extend ${system.alias} {`);
    lines.push('        // logical relationships');

    // Add logical relationships
    for (const rel of relationships) {
      lines.push(this.generateRelationshipBlock(rel, system));
    }

    lines.push('    }');
    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Build the .logical_view.c4 file content (views only)
   */
  private async buildLogicalViewContent(
    system: Element,
    views: LikeC4View[]
  ): Promise<string> {
    const lines: string[] = [];

    // Add header comment with timestamp
    const header = DslFormatter.generateFileHeader('logical_view', system.code || 'unknown');
    lines.push(header);

    lines.push('views {');
    
    // Generate views from database configuration
    if (views.length > 0) {
      for (let index = 0; index < views.length; index++) {
        const view = views[index];
        lines.push('    ');
        const viewContent = await this.generateViewFromConfig(view);
        lines.push(viewContent);
        if (index < views.length - 1) {
          lines.push('');
        }
      }
    } else {
      // Fallback: generate default views if no configuration found
      lines.push('    ');
      lines.push(`    // No views configured for system '${system.code}'`);
      lines.push('    // Please configure views in the database using /api/views endpoint');
    }

    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Generate a relationship block
   */
  private generateRelationshipBlock(rel: Relationship, system: Element): string {
    const lines: string[] = [];
    
    // Use format: system_alias.container_alias for source
    const sourceAlias = rel.source?.alias || rel.source_alias;
    const sourceVar = `${system.alias}.${sourceAlias}`;
    const targetVar = this.getTargetIdentifier(rel);
    const relType = rel.type;
    const arrow = relType ? `-[${relType}]->` : '->';

    lines.push(`        ${sourceVar} ${arrow} ${targetVar} {`);
    lines.push('            #relationship_kind_logical');
    
    if (rel.description) {
      lines.push(`            title '${C4Formatter.escapeString(rel.description)}'`);
    }
    
    lines.push('        }');
    lines.push('');

    return lines.join('\n');
  }

  /**
   * Get target identifier (could be container or system)
   */
  private getTargetIdentifier(rel: Relationship): string {
    if (!rel.target) {
      return rel.target_alias || 'unknown';
    }

    const targetAlias = rel.target.alias || rel.target_alias;

    // If target is a system, return alias only
    if (rel.target.type === ElementType.SYSTEM) {
      return targetAlias;
    }

    // If target is NOT a system, must include parent system
    // Try to get parent from relationship join
    const parent = (rel.target as any).parent;
    if (parent && parent.alias) {
      return `${parent.alias}.${targetAlias}`;
    }

    // Fallback: try parent_alias field
    if (rel.target.parent_alias) {
      return `${rel.target.parent_alias}.${targetAlias}`;
    }

    // Last resort: return with warning comment
    return targetAlias;
  }

  /**
   * Generate view from database configuration
   */
  private async generateViewFromConfig(view: LikeC4View): Promise<string> {
    const lines: string[] = [];
    
    lines.push(`    view of ${view.rootElementAlias} {`);
    lines.push(`        title '${C4Formatter.escapeString(view.title)}'`);
    lines.push('        include ');
    
    // Add include elements - resolve aliases to full paths
    if (view.includeElements && view.includeElements.length > 0) {
      // Query all elements at once for efficiency
      const elements = await this.elementRepository.find({
        where: view.includeElements.map(alias => ({ alias })),
        relations: ['parent'],
      });
      
      // Create alias to full path map
      const aliasToPathMap = new Map<string, string>();
      elements.forEach(element => {
        if (!element.alias) return; // Skip if no alias
        
        let fullPath = element.alias;
        
        // If element is a system, just use alias
        if (element.type === ElementType.SYSTEM) {
          fullPath = element.alias;
        }
        // If element has parent, build full path
        else if (element.parent?.alias) {
          fullPath = `${element.parent.alias}.${element.alias}`;
        }
        // Fallback: use parent_alias if parent relation not loaded
        else if (element.parent_alias) {
          fullPath = `${element.parent_alias}.${element.alias}`;
        }
        
        aliasToPathMap.set(element.alias, fullPath);
      });
      
      // Generate include lines with full paths
      view.includeElements.forEach(alias => {
        const fullPath = aliasToPathMap.get(alias) || alias;
        lines.push(`            ${fullPath},`);
      });
    }
    
    lines.push('            ');
    lines.push('        exclude * <-> * where ');
    lines.push('            tag = #relationship_kind_deployment');
    
    // Add auto layout if specified
    if (view.autoLayout) {
      lines.push(`    \tautoLayout ${view.autoLayout}`);
    }
    
    lines.push('\t}');

    return lines.join('\n');
  }

  /**
   * Build a map of element IDs to aliases
   */
  private buildElementIdentifierMap(containers: Element[], relationships: Relationship[]): void {
    this.elementIdMap.clear();

    // Map containers
    containers.forEach(element => {
      if (element.alias) {
        this.elementIdMap.set(element.id, element.alias);
      }
    });

    // Map relationship targets
    relationships.forEach(rel => {
      if (rel.target && rel.target.alias && !this.elementIdMap.has(rel.target.id)) {
        this.elementIdMap.set(rel.target.id, rel.target.alias);
      }
    });
  }

  /**
   * Get element alias by ID from map, fallback to ID
   */
  private getElementIdentifierById(id: string): string {
    return this.elementIdMap.get(id) || id;
  }
}
