import * as ExcelJS from 'exceljs';
import * as path from 'path';
import { ElementType, EntityStatus, SpecificationType, SpecificationStyle, SpecificationProperties } from '../types';
import { ViewType, AutoLayout } from '../entities/LikeC4View';

export interface ExcelElement {
  id: string;
  alias: string;
  nameDisplay: string;
  type: ElementType;
  parent_alias?: string;
  description?: string;
  status: EntityStatus;
  code?: string;
  tags?: string[];
}

export interface ExcelRelationship {
  id: string;
  source_alias: string;
  target_alias: string;
  type: string;
  title?: string;
  description?: string;
  status: string;
  deployment_path?: string[];
  source_system_alias: string;
}

export interface ExcelDeploymentNode {
  alias: string;
  title?: string;
  nodeType?: string;
  systemAlias?: string;
  parentAlias?: string;
  aliasPath?: string;
  instanceOf?: string;
  sortOrder: number;
  status: string;
}

export interface ExcelView {
  id: string;
  systemAlias: string;
  viewType: ViewType;
  viewName: string;
  title: string;
  rootElementAlias?: string;
  includeElements?: string[];
  rootDeploymentNodeAlias?: string;
  includeDeploymentNodes?: string[];
  autoLayout?: AutoLayout;
  isActive: boolean;
  displayOrder?: number;
}

export interface ExcelSystemData {
  system: ExcelElement;
  containers: ExcelElement[];
  relationships: ExcelRelationship[];
  deploymentNodes: ExcelDeploymentNode[];
  views: ExcelView[];
}

export interface ExcelSpecData {
  specType: SpecificationType;
  name: string;
  description?: string;
  style?: SpecificationStyle;
  properties: SpecificationProperties;
  isActive: boolean;
  displayOrder?: number;
}

/**
 * Reads and parses the Excel data file, grouping data by systemAlias
 */
export class ExcelReaderService {
  private readonly excelFilePath: string;

  constructor(filePath?: string) {
    this.excelFilePath = filePath || path.resolve(process.cwd(), 'data', 'likec4-all-data.xlsx');
  }

  /**
   * Load all systems from Excel, returning a Map keyed by systemAlias
   */
  async loadAllSystems(): Promise<Map<string, ExcelSystemData>> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(this.excelFilePath);

    const containerRows = this.parseContainerSheet(workbook);
    const treeNodes = this.parseTreeSheet(workbook);
    const prodNodes = this.parseProdSheet(workbook, containerRows);
    const views = this.parseViewSheet(workbook);

    // Build alias → systemAlias lookup from containers (used to derive source_system_alias)
    const containerToSystemMap = new Map<string, string>();
    for (const [, data] of containerRows) {
      for (const container of data.containers) {
        if (container.alias) {
          containerToSystemMap.set(container.alias, data.system.alias);
        }
      }
    }

    const relationships = this.parseRelationSheet(workbook, containerToSystemMap);

    // Build aliasPath map from tree nodes
    const treeAliasPathMap = new Map<string, string>(
      treeNodes.map(n => [n.alias, n.aliasPath || n.alias])
    );

    const result = new Map<string, ExcelSystemData>();

    for (const [systemAlias, data] of containerRows) {
      const sysRelationships = relationships.filter(r => r.source_system_alias === systemAlias);
      const sysDeploymentNodes = prodNodes.filter(n => n.systemAlias === systemAlias);
      const sysViews = views.filter(v => v.systemAlias === systemAlias);

      // Compute aliasPath for prod nodes using tree alias paths
      for (const node of sysDeploymentNodes) {
        if (node.parentAlias) {
          const parentPath = treeAliasPathMap.get(node.parentAlias) || node.parentAlias;
          node.aliasPath = `${parentPath}.${node.alias}`;
        } else {
          node.aliasPath = node.alias;
        }
      }

      result.set(systemAlias, {
        system: data.system,
        containers: data.containers,
        relationships: sysRelationships,
        deploymentNodes: [...treeNodes, ...sysDeploymentNodes],
        views: sysViews,
      });
    }

    return result;
  }

  /**
   * Load data for a single system. Throws if not found.
   */
  async loadSystem(systemAlias: string): Promise<ExcelSystemData> {
    const all = await this.loadAllSystems();
    const data = all.get(systemAlias);
    if (!data) {
      throw new Error(`System '${systemAlias}' not found in Excel file`);
    }
    return data;
  }

  /**
   * Load infrastructure (Tree sheet) nodes — used for common.deployment.c4 generation.
   * Returns only nodes with nodeType set (env, zone, vm, k8s…) and no instanceOf.
   */
  async loadTreeNodes(): Promise<ExcelDeploymentNode[]> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(this.excelFilePath);
    return this.parseTreeSheet(workbook);
  }

  /**
   * Load specifications from "Danh mục Data" and "Sheet2" sheets
   */
  async loadSpecifications(): Promise<ExcelSpecData[]> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(this.excelFilePath);

    const mainSpecs = this.parseSpecificationSheet(workbook);
    const relTypeSpecs = this.parseRelationshipTypeSheet(workbook);

    // Merge: mainSpecs already has relationship types (async, sync)
    // Add Sheet2 types that are not already present
    const existingRelNames = new Set(
      mainSpecs.filter(s => s.specType === SpecificationType.RELATIONSHIP).map(s => s.name.toLowerCase())
    );

    const extraRelSpecs = relTypeSpecs.filter(
      s => !existingRelNames.has(s.name.toLowerCase())
    );

    return [...mainSpecs, ...extraRelSpecs];
  }

  // ---------------------------------------------------------------------------
  // Sheet parsers
  // ---------------------------------------------------------------------------

  /**
   * Parse "Container" sheet.
   * Returns a Map<systemAlias, { system, containers }>
   */
  private parseContainerSheet(
    workbook: ExcelJS.Workbook
  ): Map<string, { system: ExcelElement; containers: ExcelElement[] }> {
    const sheet = workbook.getWorksheet('Container');
    if (!sheet) {
      throw new Error('Sheet "Container" not found in Excel file');
    }

    const result = new Map<string, { system: ExcelElement; containers: ExcelElement[] }>();
    const headers = this.getHeaders(sheet.getRow(1));
    const col = (name: string) => headers.get(name) ?? -1;

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const systemName = this.getCellValue(row, col('System'));
      const systemCode = this.getCellValue(row, col('System Code'));
      const containerAlias = this.getCellValue(row, col('Container Alias'));
      const containerName = this.getCellValue(row, col('Container Name'));
      const containerType = this.getCellValue(row, col('Container Type'));
      const statusRaw = this.getCellValue(row, col('Status'));
      const description = this.getCellValue(row, col('Mô tả'));

      if (!systemCode || !containerAlias || !containerName) return;

      const systemAlias = `s_${systemCode.toLowerCase()}`;

      if (!result.has(systemAlias)) {
        result.set(systemAlias, {
          system: {
            id: `system_${systemAlias}`,
            alias: systemAlias,
            nameDisplay: systemName || systemCode,
            type: ElementType.SYSTEM,
            status: EntityStatus.ACTIVE,
            code: systemCode,
          },
          containers: [],
        });
      }

      result.get(systemAlias)!.containers.push({
        id: `container_${containerAlias}`,
        alias: containerAlias,
        nameDisplay: containerName,
        type: this.mapContainerType(containerType),
        parent_alias: systemAlias,
        description: description || undefined,
        status: this.mapStatus(statusRaw),
        code: undefined,
      });
    });

    return result;
  }

  /**
   * Parse "Relation" sheet.
   * Expected columns: source_alias, target_alias, deployment_path, type (optional), title (optional)
   */
  private parseRelationSheet(
    workbook: ExcelJS.Workbook,
    containerToSystemMap: Map<string, string>
  ): ExcelRelationship[] {
    const sheet = workbook.getWorksheet('Relation');
    if (!sheet) {
      console.warn('Sheet "Relation" not found — skipping relationships');
      return [];
    }

    const headers = this.getHeaders(sheet.getRow(1));
    const col = (name: string) => headers.get(name) ?? -1;
    const results: ExcelRelationship[] = [];

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const sourceAlias = this.getCellValue(row, col('source_alias'));
      const targetAlias = this.getCellValue(row, col('target_alias'));
      const relType = this.getCellValue(row, col('type')) ?? '';
      const title = this.getCellValue(row, col('title'));
      const deploymentPathRaw = this.getCellValue(row, col('deployment_path'));

      if (!sourceAlias || !targetAlias) return;

      const sourceSystemAlias = containerToSystemMap.get(sourceAlias) || '';
      const deploymentPath = deploymentPathRaw
        ? deploymentPathRaw.split(',').map(s => s.trim()).filter(Boolean)
        : undefined;

      results.push({
        id: `rel_${sourceAlias}_${targetAlias}`,
        source_alias: sourceAlias,
        target_alias: targetAlias,
        type: relType,
        title: title || undefined,
        status: 'active',
        deployment_path: deploymentPath,
        source_system_alias: sourceSystemAlias,
      });
    });

    return results;
  }

  /**
   * Parse "Tree" sheet → shared environment/zone deployment nodes
   */
  private parseTreeSheet(workbook: ExcelJS.Workbook): ExcelDeploymentNode[] {
    const sheet = workbook.getWorksheet('Tree');
    if (!sheet) {
      console.warn('Sheet "Tree" not found — skipping tree nodes');
      return [];
    }

    const headers = this.getHeaders(sheet.getRow(1));
    const col = (name: string) => headers.get(name) ?? -1;
    const nodes: ExcelDeploymentNode[] = [];

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      // Column header may have trailing space; try both variants
      const alias = this.getCellValue(row, col('Alias Deployment Node'))
                 || this.getCellValue(row, col('Alias Deployment Node '));
      const title = this.getCellValue(row, col('Title'));
      const nodeType = this.getCellValue(row, col('Deployment Type'));
      const parentAlias = this.getCellValue(row, col('parent_alias'));
      const pathsRaw = this.getCellValue(row, col('paths (Chỉ dùng tham khảo)'))
                    || this.getCellValue(row, col('paths'));

      if (!alias) return;

      nodes.push({
        alias,
        title: title || undefined,
        nodeType: nodeType || undefined,
        systemAlias: undefined,
        parentAlias: parentAlias || undefined,
        // Convert slash notation to dot notation
        aliasPath: pathsRaw ? pathsRaw.replace(/\//g, '.') : alias,
        sortOrder: 0,
        status: 'active',
      });
    });

    return nodes;
  }

  /**
   * Parse "PROD" sheet → system-specific deployment instances
   */
  private parseProdSheet(
    workbook: ExcelJS.Workbook,
    containerRows: Map<string, { system: ExcelElement; containers: ExcelElement[] }>
  ): ExcelDeploymentNode[] {
    const sheet = workbook.getWorksheet('PROD');
    if (!sheet) {
      console.warn('Sheet "PROD" not found — skipping prod nodes');
      return [];
    }

    // containerName (lowercase) → containerAlias
    const containerNameToAliasMap = new Map<string, string>();
    for (const [, data] of containerRows) {
      for (const c of data.containers) {
        containerNameToAliasMap.set(c.nameDisplay.toLowerCase(), c.alias);
      }
    }

    // systemName (lowercase) → systemAlias
    const systemNameToAliasMap = new Map<string, string>();
    for (const [sysAlias, data] of containerRows) {
      systemNameToAliasMap.set(data.system.nameDisplay.toLowerCase(), sysAlias);
    }

    const headers = this.getHeaders(sheet.getRow(1));
    const col = (name: string) => headers.get(name) ?? -1;
    const nodes: ExcelDeploymentNode[] = [];

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const systemName = this.getCellValue(row, col('System'));
      const containerName = this.getCellValue(row, col('container name'));
      const alias = this.getCellValue(row, col('Alias Deployment Node'))
                 || this.getCellValue(row, col('Alias Deployment Node '));
      const instanceTitle = this.getCellValue(row, col('instance_title'));
      // Column header contains newline: "tree_parent_alias\n(Tham chiếu trong sheet Tree)"
      const treeParentAlias = this.getCellValue(row, col('tree_parent_alias\n(Tham chiếu trong sheet Tree)'))
                           || this.getCellValue(row, col('tree_parent_alias'));

      if (!alias || !systemName) return;

      const systemAlias = systemNameToAliasMap.get(systemName.toLowerCase());
      if (!systemAlias) return;

      const instanceOf = containerName
        ? (containerNameToAliasMap.get(containerName.toLowerCase()) || containerName)
        : undefined;

      nodes.push({
        alias,
        title: instanceTitle || containerName || undefined,
        nodeType: undefined,
        systemAlias,
        parentAlias: treeParentAlias || undefined,
        aliasPath: undefined, // computed in loadAllSystems
        instanceOf,
        sortOrder: 0,
        status: 'active',
      });
    });

    return nodes;
  }

  /**
   * Parse "View" sheet → logical and deployment views
   */
  private parseViewSheet(workbook: ExcelJS.Workbook): ExcelView[] {
    const sheet = workbook.getWorksheet('View');
    if (!sheet) {
      console.warn('Sheet "View" not found — no views will be generated');
      return [];
    }

    const headers = this.getHeaders(sheet.getRow(1));
    const col = (name: string) => headers.get(name) ?? -1;
    const views: ExcelView[] = [];
    let rowIndex = 0;

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const systemAlias = this.getCellValue(row, col('system_alias'));
      const viewType = this.getCellValue(row, col('view_type')) as ViewType;
      const viewName = this.getCellValue(row, col('view_name'));
      const title = this.getCellValue(row, col('title'));
      const rootElementAlias = this.getCellValue(row, col('root_element_alias'));
      const includeElementsRaw = this.getCellValue(row, col('include_elements'));
      const rootDeploymentNodeAlias = this.getCellValue(row, col('root_deployment_node_alias'));
      const includeDeploymentNodesRaw = this.getCellValue(row, col('include_deployment_nodes'));
      const autoLayout = this.getCellValue(row, col('auto_layout')) as AutoLayout | null;

      if (!systemAlias || !viewType || !viewName || !title) return;

      views.push({
        id: `view_${systemAlias}_${viewName}_${rowIndex++}`,
        systemAlias,
        viewType,
        viewName,
        title,
        rootElementAlias: rootElementAlias || undefined,
        includeElements: includeElementsRaw
          ? includeElementsRaw.split(',').map(s => s.trim()).filter(Boolean)
          : undefined,
        rootDeploymentNodeAlias: rootDeploymentNodeAlias || undefined,
        includeDeploymentNodes: includeDeploymentNodesRaw
          ? includeDeploymentNodesRaw.split(',').map(s => s.trim()).filter(Boolean)
          : undefined,
        autoLayout: autoLayout || undefined,
        isActive: true,
        displayOrder: rowIndex,
      });
    });

    return views;
  }

  /**
   * Parse "Danh mục Data" sheet → LikeC4 specifications
   * Columns: Special Type, Container Type, Style
   */
  private parseSpecificationSheet(workbook: ExcelJS.Workbook): ExcelSpecData[] {
    const sheet = workbook.getWorksheet('Danh mục Data');
    if (!sheet) {
      console.warn('Sheet "Danh mục Data" not found — skipping specifications');
      return [];
    }

    const headers = this.getHeaders(sheet.getRow(1));
    const col = (name: string) => headers.get(name) ?? -1;
    const specs: ExcelSpecData[] = [];
    let order = 0;

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const specialType = this.getCellValue(row, col('Special Type'));
      const containerType = this.getCellValue(row, col('Container Type'));
      const styleRaw = this.getCellValue(row, col('Style'));

      if (!specialType || !containerType) return;

      const specType = this.mapSpecType(specialType);
      if (!specType) return;

      let style: SpecificationStyle | undefined;
      if (styleRaw) {
        try {
          style = JSON.parse(styleRaw);
        } catch {
          console.warn(`Invalid JSON in Style for "${containerType}": ${styleRaw}`);
        }
      }

      specs.push({
        specType,
        name: containerType,
        style,
        properties: {},
        isActive: true,
        displayOrder: order++,
      });
    });

    return specs;
  }

  /**
   * Parse "Sheet2" → relationship type specifications
   * Columns: STT, Kết nối, Mô tả
   */
  private parseRelationshipTypeSheet(workbook: ExcelJS.Workbook): ExcelSpecData[] {
    const sheet = workbook.getWorksheet('Sheet2');
    if (!sheet) return [];

    const headers = this.getHeaders(sheet.getRow(1));
    const col = (name: string) => headers.get(name) ?? -1;
    const specs: ExcelSpecData[] = [];
    let order = 100;

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const name = this.getCellValue(row, col('Kết nối'));
      const description = this.getCellValue(row, col('Mô tả'));

      if (!name) return;

      specs.push({
        specType: SpecificationType.RELATIONSHIP,
        name,
        description: description || undefined,
        properties: {},
        isActive: true,
        displayOrder: order++,
      });
    });

    return specs;
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Build a header name → column number map from a row.
   *
   * Uses cell.text which ExcelJS resolves correctly for all cell types:
   * plain strings, formula results, rich text, hyperlinks, etc.
   */
  private getHeaders(row: ExcelJS.Row): Map<string, number> {
    const map = new Map<string, number>();
    row.eachCell((cell, colNumber) => {
      const text = cell.text.trim();
      if (text) {
        map.set(text, colNumber);
      }
    });
    return map;
  }

  /**
   * Read a cell value as a trimmed string, or null if empty.
   *
   * Uses cell.text instead of cell.value.toString() to avoid "[object Object]"
   * on formula cells (where cell.value is { formula: "...", result: "..." }).
   */
  private getCellValue(row: ExcelJS.Row, colNumber: number): string | null {
    if (colNumber < 1) return null;
    const text = row.getCell(colNumber).text.trim();
    return text || null;
  }

  private mapContainerType(type: string | null): ElementType {
    if (!type) return ElementType.CONTAINER;
    switch (type.toLowerCase()) {
      case 'database':
      case 'db':
        return ElementType.DATABASE;
      case 'actor':
        return ElementType.ACTOR;
      case 'gateway':
        return ElementType.GATEWAY;
      case 'component':
        return ElementType.COMPONENT;
      case 'system':
        return ElementType.SYSTEM;
      default:
        return ElementType.CONTAINER;
    }
  }

  private mapStatus(status: string | null): EntityStatus {
    if (!status) return EntityStatus.ACTIVE;
    switch (status.toUpperCase()) {
      case 'ACTIVE':
        return EntityStatus.ACTIVE;
      case 'INACTIVE':
        return EntityStatus.INACTIVE;
      case 'DEPRECATED':
        return EntityStatus.DEPRECATED;
      default:
        return EntityStatus.PLANNED;
    }
  }

  private mapSpecType(raw: string): SpecificationType | null {
    switch (raw.toLowerCase()) {
      case 'element':
        return SpecificationType.ELEMENT;
      case 'deploymentnode':
      case 'deploymentNode':
        return SpecificationType.DEPLOYMENT_NODE;
      case 'relationship':
        return SpecificationType.RELATIONSHIP;
      case 'tag':
        return SpecificationType.TAG;
      default:
        return null;
    }
  }
}
