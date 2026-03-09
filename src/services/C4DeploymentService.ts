import { Repository } from 'typeorm';
import { Element } from '../entities/Element';
import { Relationship } from '../entities/Relationship';
import { DeploymentNode } from '../entities/DeploymentNode';
import { LikeC4View } from '../entities/LikeC4View';
import { ElementType } from '../types';
import { C4Formatter } from '../utils/c4Formatter';
import { DslFormatter } from '../utils/dslFormatter';
import { ExcelElement, ExcelRelationship, ExcelDeploymentNode, ExcelView } from './ExcelReaderService';

/**
 * Service to generate .deployment.c4 files
 * Contains deployment relationships (with routing through gateways), deployment mappings, and deployment views
 */
export class C4DeploymentService {
  private elementIdMap: Map<string, string> = new Map();
  private elementMap: Map<string, Element> = new Map();

  constructor(
    private elementRepository: Repository<Element>,
    private relationshipRepository: Repository<Relationship>,
    private deploymentNodeRepository: Repository<DeploymentNode>,
    private viewRepository?: Repository<LikeC4View>
  ) {}

  /**
   * Generate .deployment.c4 content for a system (model + deployment mappings, no views)
   */
  async generateDeploymentFile(systemAlias: string): Promise<string> {
    // Find the system
    const system = await this.elementRepository.findOne({
      where: { alias: systemAlias, type: ElementType.SYSTEM },
    });

    if (!system) {
      throw new Error(`System with alias '${systemAlias}' not found`);
    }

    // Find all containers of this system (with parent for system reference)
    const containers = await this.elementRepository
      .createQueryBuilder('element')
      .leftJoinAndSelect('element.parent', 'parent')
      .where('element.parent_alias = :systemAlias', { systemAlias: system.alias })
      .getMany();

    const containerIds = containers.map(c => c.id);

    // Get container aliases
    const containerAliases = containers.map(c => c.alias).filter(Boolean);

    // Get deployment relationships for this system (using system alias)
    const relationships = await this.getDeploymentRelationships(system.alias!);

    // Get deployment nodes for this system (using system alias)
    const deploymentNodes = await this.deploymentNodeRepository.find({
      where: { 
        systemAlias: system.alias,
        status: 'active',
      },
      order: {
        aliasPath: 'ASC',
        sortOrder: 'ASC',
      },
    });

    // Debug: print containers and relationships before building identifier map
    console.log('[generateDeploymentFile] containers:', containers.map(c => ({
      id: c.id,
      alias: c.alias,
      type: c.type,
      code: c.code,
      parent_alias: c.parent_alias
    })));
    console.log('[generateDeploymentFile] relationships:', relationships.map(r => ({
      id: r.id,
      source_alias: r.source_alias,
      target_alias: r.target_alias,
      type: r.type,
      deployment_path: r.deployment_path,
      description: r.description
    })));
    // Build element ID to identifier map for better readability
    await this.buildElementIdentifierMap(containers, relationships);

    return this.buildDeploymentContent(system, relationships, deploymentNodes);
  }

  /**
   * Generate .deployment_view.c4 content for a system (views only)
   */
  async generateDeploymentViewFile(systemAlias: string): Promise<string> {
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
          viewType: 'deployment',
          isActive: true,
        },
        order: {
          displayOrder: 'ASC',
          viewName: 'ASC',
        },
      });
    }

    return await this.buildDeploymentViewContent(system, views);
  }

  /**
   * Get deployment relationships for a specific system
   * Uses source_system_alias for efficient querying
   */
  private async getDeploymentRelationships(systemAlias: string): Promise<Relationship[]> {
    return this.relationshipRepository.find({
      where: {
        source_system_alias: systemAlias,
        status: 'active',
      },
      relations: ['source', 'target'],
      order: {
        source_alias: 'ASC',
        target_alias: 'ASC',
      },
    });
  }

  /**
   * Build the .deployment.c4 file content (model + deployment mappings, no views)
   */
  private buildDeploymentContent(
    system: Element,
    relationships: Relationship[],
    deploymentNodes: DeploymentNode[]
  ): string {
    const lines: string[] = [];

    // Add header comment with timestamp
    const header = DslFormatter.generateFileHeader('deployment', system.code || 'unknown');
    lines.push(header);
    lines.push('');

    // Include common deployment infrastructure
    // lines.push('include common.deployment.c4');
    lines.push('');

    // Build model section with deployment relationships
    lines.push('model {');
    lines.push(`    extend ${system.alias} {`);
    lines.push('        ');
    lines.push('        // deployment relationships');

    if (relationships.length > 0) {
      // Sort relationships: internal (both source and target belong to current system) first, then external
      const sortedRelationships = this.sortRelationshipsBySystemPriority(relationships, system.alias!);
      
      // Track if we need to add a separator comment
      let hasInternalRels = false;
      let hasExternalRels = false;
      
      // Generate deployment relationships with routing
      for (const rel of sortedRelationships) {
        // Check if this is an internal or external relationship
        const isInternal = rel.source?.parent_alias === system.alias && 
                          rel.target?.parent_alias === system.alias;
        
        // Add separator comment when switching from internal to external
        if (!isInternal && !hasExternalRels && hasInternalRels) {
          lines.push('        ');
          lines.push('        // external relationships');
        }
        
        if (isInternal) {
          hasInternalRels = true;
        } else {
          hasExternalRels = true;
        }
        
        lines.push(...this.generateDeploymentRelationships(rel));
      }
    }

    lines.push('    }');
    lines.push('}');
    lines.push('');
    lines.push('');

    // Build deployment mappings section
    lines.push('deployment {');
    
    // Filter nodes that have instanceOf (actual deployments)
    const deploymentMappings = deploymentNodes.filter(node => node.instanceOf);
    
    for (const node of deploymentMappings) {
      if (!node.instanceOf) continue;
      
      // Get parent path by removing the node's own alias from aliasPath
      // e.g., env_PROD.zone_AWS.k8s_cluster.PILOT_wc_be_1
      //    -> env_PROD.zone_AWS.k8s_cluster
      const aliasPath = node.aliasPath || node.alias;
      const pathParts = aliasPath.split('.');
      
      // Remove the last part (the node's own alias) to get parent path
      pathParts.pop();
      const parentPath = pathParts.join('.');
      
      // Skip nodes with no parent path (tree_parent_alias was empty)
      if (!parentPath) continue;
      
      // Convert parent path to dot notation
      const dotNotationPath = parentPath.replace(/\//g, '.');
      
      // Use node alias as instance name
      const instanceName = node.alias;
      
      // Get full identifier for instanceOf (with system alias if it's a container)
      const instanceOfIdentifier = this.getInstanceOfIdentifier(node.instanceOf);
      
      // Add extend block
      lines.push(`    extend ${dotNotationPath} {`);
      if (node.title) {
        lines.push(`        ${instanceName} = instanceOf ${instanceOfIdentifier} {`);
        lines.push(`            title '${C4Formatter.escapeString(node.title)}'`);
        lines.push(`        }`);
      } else {
        lines.push(`        ${instanceName} = instanceOf ${instanceOfIdentifier}`);
      }
      lines.push(`    }`);
      lines.push('');
    }

    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Build the .deployment_view.c4 file content (views only)
   */
  private async buildDeploymentViewContent(system: Element, views: LikeC4View[]): Promise<string> {
    const lines: string[] = [];

    // Add header comment with timestamp
    const header = DslFormatter.generateFileHeader('deployment_view', system.code || 'unknown');
    lines.push(header);

    lines.push('views {');
    
    // Generate views from database configuration
    if (views.length > 0) {
      for (let index = 0; index < views.length; index++) {
        const view = views[index];
        lines.push('    ');
        const viewContent = await this.generateDeploymentViewFromConfig(view);
        lines.push(viewContent);
        if (index < views.length - 1) {
          lines.push('    ');
        }
      }
    } else {
      // Fallback: show message if no configuration found
      lines.push('    ');
      lines.push(`    // No deployment views configured for system '${system.code}'`);
      lines.push('    // Please configure views in the database using /api/views endpoint');
    }

    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Sort relationships by system priority: internal relationships first, then external
   * Internal relationships: both source and target belong to the current system
   * External relationships: source or target belongs to external system
   */
  private sortRelationshipsBySystemPriority(
    relationships: Relationship[],
    systemAlias: string
  ): Relationship[] {
    const internal: Relationship[] = [];
    const external: Relationship[] = [];
    
    for (const rel of relationships) {
      // Check if both source and target belong to current system
      const sourceIsInternal = rel.source?.parent_alias === systemAlias;
      const targetIsInternal = rel.target?.parent_alias === systemAlias;
      
      if (sourceIsInternal && targetIsInternal) {
        internal.push(rel);
      } else {
        external.push(rel);
      }
    }
    
    // Return internal first, then external
    return [...internal, ...external];
  }

  /**
   * Generate deployment relationships with routing through gateways
   * If deployment_path is defined, create intermediate relationships
   * Otherwise, create direct relationship
   */
  private generateDeploymentRelationships(rel: Relationship): string[] {
    const lines: string[] = [];

    if (!rel.deployment_path || rel.deployment_path.length === 0) {
      // Direct deployment relationship (no intermediate gateways)
      lines.push(this.generateSingleRelationship(
        rel.source_alias,
        rel.target_alias,
        rel.type || '',
        rel.title
      ));
    } else {
      // Build chain: source -> gateway1 -> gateway2 -> ... -> target
      const path = [rel.source_alias, ...rel.deployment_path, rel.target_alias];
      
      for (let i = 0; i < path.length - 1; i++) {
        lines.push(this.generateSingleRelationship(
          path[i],
          path[i + 1],
          rel.type || '',
          rel.title
        ));
      }
    }

    return lines;
  }

  /**
   * Generate a single deployment relationship
   */
  private generateSingleRelationship(
    sourceAlias: string,
    targetAlias: string,
    relType: string,
    title?: string
  ): string {
    const lines: string[] = [];
    
    const sourceVar = this.getFullElementIdentifier(sourceAlias);
    const targetVar = this.getFullElementIdentifier(targetAlias);
    const arrow = relType ? `-[${relType}]->` : '->';

    lines.push(`        ${sourceVar} ${arrow} ${targetVar} {`);
    lines.push('            #relationship_kind_deployment');
    
    if (title) {
      lines.push(`            title '${C4Formatter.escapeString(title)}'`);
    }
    
    lines.push('        }');
    lines.push('');

    return lines.join('\n');
  }

  /**
   * Get element identifier by alias from map
   */
  private getElementIdentifier(elementAlias: string): string {
    return this.elementIdMap.get(elementAlias) || elementAlias;
  }

  /**
   * Get full element identifier with system alias prefix for child elements
   * Format: <system_alias>.<element_alias> for elements with parent (container, gateway, database, etc.)
   * Format: <element_alias> for elements without parent (external systems)
   */
  private getFullElementIdentifier(elementAlias: string): string {
    const element = this.elementMap.get(elementAlias);
    const identifier = this.getElementIdentifier(elementAlias);

    // If element not found in map, return identifier as-is
    if (!element) {
      return identifier;
    }

    // If element is a system, return identifier only
    if (element.type === ElementType.SYSTEM) {
      return identifier;
    }

    // If element is NOT a system, must include parent system alias
    if (element.parent?.alias) {
      return `${element.parent.alias}.${identifier}`;
    }

    // Fallback: try parent_alias field
    if (element.parent_alias) {
      return `${element.parent_alias}.${identifier}`;
    }

    // Last resort: return identifier without prefix
    return identifier;
  }

  /**
   * Get instanceOf identifier with full system alias prefix
   * Handles both formats:
   * - "c_ms019" -> "s_bpm.c_ms019" (if element is found and has parent)
   * - "gw_f5" -> "s_bpm.gw_f5" (if gateway has parent system)
   * - "s_bpm.c_ms019" -> "s_bpm.c_ms019" (already has prefix, keep as-is)
   */
  private getInstanceOfIdentifier(instanceOf: string): string {
    // Extract the last part after dot (could be already prefixed or not)
    const parts = instanceOf.split('.');
    const elementAlias = parts[parts.length - 1];

    // Try to get full identifier with system prefix if element has parent
    return this.getFullElementIdentifier(elementAlias);
  }

  /**
   * Generate deployment view from database configuration
   */
  private async generateDeploymentViewFromConfig(view: LikeC4View): Promise<string> {
    const lines: string[] = [];
    
    lines.push(`    deployment view ${view.rootDeploymentNodeAlias} {`);
    lines.push(`        title '${C4Formatter.escapeString(view.title)}'`);
    lines.push('        include ');
    
    // Add include deployment nodes - resolve aliases to paths
    if (view.includeDeploymentNodes && view.includeDeploymentNodes.length > 0) {
      // Collect all node aliases: explicit + instance children
      const allNodeAliases = new Set<string>(view.includeDeploymentNodes);
      
      // Query explicitly included nodes
      const explicitNodes = await this.deploymentNodeRepository.find({
        where: view.includeDeploymentNodes.map(alias => ({ alias })),
      });
      
      // For each explicitly included node, find all instance children (nodes with instanceOf but no nodeType)
      for (const node of explicitNodes) {
        const instanceChildren = await this.deploymentNodeRepository
          .createQueryBuilder('node')
          .where('node.parent_alias = :parentAlias', { parentAlias: node.alias })
          .andWhere('(node.node_type IS NULL OR node.node_type = :empty)', { empty: '' })
          .andWhere('node.instance_of IS NOT NULL')
          .andWhere('node.status = :status', { status: 'active' })
          .getMany();
        
        instanceChildren.forEach(child => allNodeAliases.add(child.alias));
      }
      
      // Query all nodes (explicit + instance children)
      const nodes = await this.deploymentNodeRepository.find({
        where: Array.from(allNodeAliases).map(alias => ({ alias })),
      });
      
      // Debug: log nodes to see if instance nodes are included
      console.log('[generateDeploymentViewFromConfig] view.includeDeploymentNodes (explicit):', view.includeDeploymentNodes);
      console.log('[generateDeploymentViewFromConfig] all nodes (explicit + instances):', Array.from(allNodeAliases));
      console.log('[generateDeploymentViewFromConfig] queried nodes:', nodes.map(n => ({
        alias: n.alias,
        nodeType: n.nodeType,
        instanceOf: n.instanceOf,
        aliasPath: n.aliasPath
      })));
      
      // Create alias to path map
      const aliasToPathMap = new Map<string, string>();
      nodes.forEach(node => {
        aliasToPathMap.set(node.alias, node.aliasPath || node.alias);
      });
      
      // Generate include lines with dot notation, sorted by path
      const sortedAliases = Array.from(allNodeAliases).sort((a, b) => {
        const pathA = aliasToPathMap.get(a) || a;
        const pathB = aliasToPathMap.get(b) || b;
        return pathA.localeCompare(pathB);
      });
      
      sortedAliases.forEach(alias => {
        const path = aliasToPathMap.get(alias) || alias;
        // Convert slash notation to dot notation (e.g., prod/prod_mb/vm -> prod.prod_mb.vm)
        const dotNotationPath = path.replace(/\//g, '.');
        lines.push(`            ${dotNotationPath},`);
      });
    }
    
    lines.push('            ');
    lines.push('        exclude * <-> * where ');
    lines.push('            tag = #relationship_kind_logical');
    lines.push('    }');

    return lines.join('\n');
  }

  /**
   * Generate .deployment.c4 content from in-memory Excel data (no DB access)
   */
  async generateDeploymentFileFromData(
    system: ExcelElement,
    containers: ExcelElement[],
    relationships: ExcelRelationship[],
    deploymentNodes: ExcelDeploymentNode[]
  ): Promise<string> {
    // Populate element maps from in-memory data
    await this.buildElementIdentifierMapFromData(containers, relationships);

    return this.buildDeploymentContent(
      system as unknown as Element,
      relationships as unknown as Relationship[],
      deploymentNodes as unknown as DeploymentNode[]
    );
  }

  /**
   * Generate .deployment_view.c4 content from in-memory Excel data (no DB access)
   */
  async generateDeploymentViewFileFromData(
    system: ExcelElement,
    deploymentNodes: ExcelDeploymentNode[],
    views: ExcelView[]
  ): Promise<string> {
    // Build alias → aliasPath map from all nodes (tree + prod)
    const nodeAliasPathMap = new Map<string, string>();
    for (const node of deploymentNodes) {
      nodeAliasPathMap.set(node.alias, node.aliasPath || node.alias);
    }

    return this.buildDeploymentViewContentFromData(
      system as unknown as Element,
      views,
      nodeAliasPathMap,
      deploymentNodes
    );
  }

  /**
   * Build .deployment_view.c4 content using in-memory node data (no DB queries)
   */
  private async buildDeploymentViewContentFromData(
    system: Element,
    views: ExcelView[],
    nodeAliasPathMap: Map<string, string>,
    allNodes: ExcelDeploymentNode[]
  ): Promise<string> {
    const lines: string[] = [];

    const header = DslFormatter.generateFileHeader('deployment_view', system.code || 'unknown');
    lines.push(header);
    lines.push('views {');

    if (views.length > 0) {
      for (let index = 0; index < views.length; index++) {
        const view = views[index];
        lines.push('    ');
        const viewContent = this.generateDeploymentViewFromExcelConfig(
          view,
          nodeAliasPathMap,
          allNodes
        );
        lines.push(viewContent);
        if (index < views.length - 1) {
          lines.push('    ');
        }
      }
    } else {
      lines.push('    ');
      lines.push(`    // No deployment views configured for system '${system.code}'`);
      lines.push('    // Please add a "View" sheet to the Excel file to configure views');
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Generate a single deployment view block from ExcelView config (no DB queries)
   */
  private generateDeploymentViewFromExcelConfig(
    view: ExcelView,
    nodeAliasPathMap: Map<string, string>,
    allNodes: ExcelDeploymentNode[]
  ): string {
    const lines: string[] = [];

    lines.push(`    deployment view ${view.rootDeploymentNodeAlias} {`);
    lines.push(`        title '${C4Formatter.escapeString(view.title)}'`);
    lines.push('        include ');

    if (view.includeDeploymentNodes && view.includeDeploymentNodes.length > 0) {
      const allNodeAliases = new Set<string>(view.includeDeploymentNodes);

      // Add instance children for each explicitly included node
      for (const parentAlias of view.includeDeploymentNodes) {
        const instanceChildren = allNodes.filter(
          n => n.parentAlias === parentAlias && n.instanceOf && !n.nodeType
        );
        instanceChildren.forEach(child => allNodeAliases.add(child.alias));
      }

      const sortedAliases = Array.from(allNodeAliases).sort((a, b) => {
        const pathA = nodeAliasPathMap.get(a) || a;
        const pathB = nodeAliasPathMap.get(b) || b;
        return pathA.localeCompare(pathB);
      });

      sortedAliases.forEach(alias => {
        const path = nodeAliasPathMap.get(alias) || alias;
        const dotPath = path.replace(/\//g, '.');
        lines.push(`            ${dotPath},`);
      });
    }

    lines.push('            ');
    lines.push('        exclude * <-> * where ');
    lines.push('            tag = #relationship_kind_logical');
    lines.push('    }');

    return lines.join('\n');
  }

  /**
   * Build element identifier maps from in-memory Excel data (no DB queries)
   */
  private async buildElementIdentifierMapFromData(
    containers: ExcelElement[],
    relationships: ExcelRelationship[]
  ): Promise<void> {
    this.elementIdMap.clear();
    this.elementMap.clear();

    containers.forEach(element => {
      if (element.alias) {
        this.elementIdMap.set(element.alias, element.alias);
        this.elementMap.set(element.alias, element as unknown as Element);
      }
    });

    // Also map elements referenced only in relationships (e.g., external system aliases)
    const extraAliases = new Set<string>();
    relationships.forEach(rel => {
      if (rel.deployment_path) {
        rel.deployment_path.forEach(alias => extraAliases.add(alias));
      }
      if (rel.source_alias && !this.elementIdMap.has(rel.source_alias)) {
        extraAliases.add(rel.source_alias);
      }
      if (rel.target_alias && !this.elementIdMap.has(rel.target_alias)) {
        extraAliases.add(rel.target_alias);
      }
    });

    // For aliases not found in containers, create minimal element stubs
    for (const alias of extraAliases) {
      if (!this.elementIdMap.has(alias)) {
        this.elementIdMap.set(alias, alias);
        const stub: Partial<Element> = {
          alias,
          nameDisplay: alias,
          type: ElementType.SYSTEM,
          parent_alias: undefined,
        };
        this.elementMap.set(alias, stub as Element);
      }
    }
  }

  /**
   * Get all available system codes that have deployment nodes
   */
  async getAvailableSystemCodes(): Promise<string[]> {
    const result = await this.deploymentNodeRepository
      .createQueryBuilder('node')
      .innerJoin('elements', 'element', 'element.alias = node.system_alias')
      .select('DISTINCT element.code', 'code')
      .where('node.system_alias IS NOT NULL')
      .andWhere('node.status = :status', { status: 'active' })
      .andWhere('element.type = :type', { type: ElementType.SYSTEM })
      .getRawMany();

    return result.map(r => r.code).filter(Boolean);
  }

  /**
   * Get deployment nodes for a specific system
   */
  async getSystemDeploymentNodes(systemAlias: string): Promise<DeploymentNode[]> {
    // Validate system exists
    const system = await this.elementRepository.findOne({
      where: { alias: systemAlias, type: ElementType.SYSTEM },
    });

    if (!system) {
      throw new Error(`System with alias '${systemAlias}' not found`);
    }

    return this.deploymentNodeRepository.find({
      where: { 
        systemAlias: systemAlias,
        status: 'active',
      },
      order: {
        aliasPath: 'ASC',
        sortOrder: 'ASC',
      },
    });
  }

  /**
   * Build a map of element aliases to readable identifiers
   */
  private async buildElementIdentifierMap(containers: Element[], relationships: Relationship[]): Promise<void> {
    this.elementIdMap.clear();
    this.elementMap.clear();

    // Map containers
    containers.forEach(element => {
      if (element.alias) {
        const identifier = this.generateElementIdentifier(element);
        this.elementIdMap.set(element.alias, identifier);
        this.elementMap.set(element.alias, element);
      }
    });

    // Collect all element aliases from relationships
    // Debug: log the number of relationships before processing
    console.log(`[buildElementIdentifierMap] Number of relationships: ${relationships.length}`);
    const elementAliasesToQuery = new Set<string>();
    relationships.forEach(rel => {
      if (rel.deployment_path) {
        rel.deployment_path.forEach(alias => elementAliasesToQuery.add(alias));
      }
      if (rel.source?.alias && !this.elementIdMap.has(rel.source.alias)) {
        elementAliasesToQuery.add(rel.source.alias);
      }
      if (rel.target?.alias && !this.elementIdMap.has(rel.target.alias)) {
        elementAliasesToQuery.add(rel.target.alias);
      }
    });

    // Query missing elements by alias (include parent for system reference)
    if (elementAliasesToQuery.size > 0) {
      const missingElements = await this.elementRepository
        .createQueryBuilder('element')
        .leftJoinAndSelect('element.parent', 'parent')
        .where('element.alias IN (:...aliases)', { aliases: Array.from(elementAliasesToQuery) })
        .getMany();
      
      missingElements.forEach(element => {
        if (element.alias) {
          const identifier = this.generateElementIdentifier(element);
          this.elementIdMap.set(element.alias, identifier);
          this.elementMap.set(element.alias, element);
        }
      });
    }
  }

  /**
   * Generate readable identifier for an element
   */
  private generateElementIdentifier(element: Element): string {
    // Priority 1: Use alias if available (alias already has prefix like c_, db_, gw_)
    if (element.alias) {
      return element.alias;
    }
    
    const prefix = this.getVariablePrefix(element.type);
    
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
      case ElementType.GATEWAY:
        return 'gw';
      default:
        return 'c';
    }
  }

  /**
   * Convert string to snake_case for better readability
   */
  private convertToSnakeCase(str: string): string {
    return str
      .trim()
      .toLowerCase()
      .replace(/[\s\-\.]+/g, '_')
      .replace(/[^a-z0-9_]/g, '')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  /**
   * Sanitize element ID to be a valid C4 identifier
   */
  private sanitizeIdentifier(id: string): string {
    return id.replace(/[^a-zA-Z0-9_]/g, '_');
  }
}
