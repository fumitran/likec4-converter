import { Repository, IsNull } from 'typeorm';
import { DeploymentNode } from '../entities/DeploymentNode';
import { DslFormatter } from '../utils/dslFormatter';
import { ExcelDeploymentNode } from './ExcelReaderService';

/**
 * Service to generate common.deployment.c4 file
 * Contains deployment node structure (environment, zones, VMs, kubernetes, etc.)
 */
export class C4CommonDeploymentService {
  constructor(
    private deploymentNodeRepository: Repository<DeploymentNode>
  ) {}

  /**
   * Generate common.deployment.c4 content
   * This file contains the deployment infrastructure skeleton
   * Only includes nodes WITHOUT instance_of (infrastructure nodes)
   */
  async generateCommonDeploymentFile(): Promise<string> {
    // Get only infrastructure nodes (instance_of = NULL)
    const nodes = await this.deploymentNodeRepository
      .createQueryBuilder('node')
      .where('node.status = :status', { status: 'active' })
      .andWhere('node.instance_of IS NULL')
      .orderBy('node.alias_path', 'ASC')
      .addOrderBy('node.sort_order', 'ASC')
      .getMany();

    if (nodes.length === 0) {
      throw new Error('No active infrastructure nodes found in database');
    }

    return this.buildDeploymentContent(nodes);
  }

  /**
   * Build the common.deployment.c4 file content
   */
  private buildDeploymentContent(nodes: DeploymentNode[]): string {
    const lines: string[] = [];

    // Add header comment with timestamp
    const header = DslFormatter.generateFileHeader('common_deployment', 'infrastructure');
    lines.push(header);

    // Build tree structure
    const rootNodes = nodes.filter(n => !n.parentAlias);
    
    lines.push('deployment {');
    
    for (const rootNode of rootNodes) {
      lines.push(...this.buildNodeRecursive(rootNode, nodes, 1));
    }
    
    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Recursively build deployment node structure
   */
  private buildNodeRecursive(
    node: DeploymentNode,
    allNodes: DeploymentNode[],
    indentLevel: number
  ): string[] {
    const lines: string[] = [];
    const indent = '    '.repeat(indentLevel);

    // Find children of this node
    const children = allNodes.filter(n => n.parentAlias === node.alias);

    // Build node declaration
    const nodeDeclaration = this.buildNodeDeclaration(node);
    lines.push(`${indent}${nodeDeclaration} {`);

    // Add title if exists
    if (node.title) {
      lines.push(`${indent}    title '${this.escapeString(node.title)}'`);
      lines.push('');
    }

    // Note: instanceOf is NOT rendered in common.deployment.c4
    // It's only used for system-specific deployment files (e.g., bpm.deployment.c4)

    // Recursively add children
    for (const child of children) {
      lines.push(...this.buildNodeRecursive(child, allNodes, indentLevel + 1));
      lines.push(''); // Blank line between siblings
    }

    // Remove last blank line if it exists
    if (lines[lines.length - 1] === '') {
      lines.pop();
    }

    lines.push(`${indent}}`);

    return lines;
  }

  /**
   * Build node declaration line (e.g., "environment UAT", "zone MB", "vm apigee_vm")
   */
  private buildNodeDeclaration(node: DeploymentNode): string {
    return `${node.nodeType} ${node.alias}`;
  }

  /**
   * Escape special characters in strings for C4 DSL
   */
  private escapeString(str: string): string {
    return str
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t');
  }

  /**
   * Generate common.deployment.c4 content from in-memory Excel tree nodes (no DB access).
   * Only uses nodes that have nodeType set (infrastructure nodes, no instanceOf).
   */
  generateCommonDeploymentFileFromData(nodes: ExcelDeploymentNode[]): string {
    // Keep only infrastructure nodes (nodeType present, no instanceOf)
    const infraNodes = nodes.filter(n => n.nodeType && !n.instanceOf);

    if (infraNodes.length === 0) {
      throw new Error('No infrastructure nodes found in Excel Tree sheet');
    }

    return this.buildDeploymentContent(infraNodes as unknown as DeploymentNode[]);
  }

  /**
   * Get deployment nodes filtered by path pattern
   * Useful for filtering by environment or zone
   */
  async getNodesByPathPattern(pathPattern: string): Promise<DeploymentNode[]> {
    return this.deploymentNodeRepository
      .createQueryBuilder('node')
      .where('node.alias_path LIKE :pattern', { pattern: `${pathPattern}%` })
      .andWhere('node.status = :status', { status: 'active' })
      .orderBy('node.alias_path', 'ASC')
      .addOrderBy('node.sort_order', 'ASC')
      .getMany();
  }

  /**
   * Get deployment node by alias
   */
  async getNodeByAlias(alias: string): Promise<DeploymentNode | null> {
    return this.deploymentNodeRepository.findOne({
      where: { alias },
    });
  }

  /**
   * Get all root nodes (environments)
   */
  async getRootNodes(): Promise<DeploymentNode[]> {
    return this.deploymentNodeRepository.find({
      where: { parentAlias: IsNull(), status: 'active' },
      order: { sortOrder: 'ASC' },
    });
  }

  /**
   * Get all children of a node
   */
  async getChildren(parentAlias: string): Promise<DeploymentNode[]> {
    return this.deploymentNodeRepository.find({
      where: { parentAlias, status: 'active' },
      order: { sortOrder: 'ASC' },
    });
  }

  /**
   * Get deployment tree as hierarchical structure
   */
  async getDeploymentTree(): Promise<DeploymentNodeTree[]> {
    const allNodes = await this.deploymentNodeRepository.find({
      where: { status: 'active' },
      order: {
        aliasPath: 'ASC',
        sortOrder: 'ASC',
      },
    });

    const rootNodes = allNodes.filter(n => !n.parentAlias);
    return rootNodes.map(root => this.buildNodeTree(root, allNodes));
  }

  /**
   * Build hierarchical tree structure for a node
   */
  private buildNodeTree(
    node: DeploymentNode,
    allNodes: DeploymentNode[]
  ): DeploymentNodeTree {
    const children = allNodes.filter(n => n.parentAlias === node.alias);
    
    return {
      alias: node.alias,
      title: node.title,
      nodeType: node.nodeType,
      systemAlias: node.systemAlias,
      aliasPath: node.aliasPath,
      instanceOf: node.instanceOf,
      children: children.map(child => this.buildNodeTree(child, allNodes)),
    };
  }
}

/**
 * Deployment node tree structure for API responses
 */
export interface DeploymentNodeTree {
  alias: string;
  title?: string;
  nodeType?: string;
  systemAlias?: string;
  aliasPath?: string;
  instanceOf?: string;
  children: DeploymentNodeTree[];
}
