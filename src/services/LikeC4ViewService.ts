import { Repository } from 'typeorm';
import { LikeC4View, ViewType } from '../entities/LikeC4View';
import { Element } from '../entities/Element';
import { DeploymentNode } from '../entities/DeploymentNode';
import { ElementType } from '../types';

/**
 * Service for managing LikeC4 view configurations
 */
export class LikeC4ViewService {
  constructor(
    private viewRepository: Repository<LikeC4View>,
    private elementRepository?: Repository<Element>,
    private deploymentNodeRepository?: Repository<DeploymentNode>
  ) {}

  /**
   * Get all views
   */
  async getAllViews(): Promise<LikeC4View[]> {
    return this.viewRepository.find({
      order: {
        systemAlias: 'ASC',
        viewType: 'ASC',
        displayOrder: 'ASC',
        viewName: 'ASC',
      },
    });
  }

  /**
   * Get all active views
   */
  async getActiveViews(): Promise<LikeC4View[]> {
    return this.viewRepository.find({
      where: { isActive: true },
      order: {
        systemAlias: 'ASC',
        viewType: 'ASC',
        displayOrder: 'ASC',
        viewName: 'ASC',
      },
    });
  }

  /**
   * Get views by system alias
   */
  async getViewsBySystemAlias(systemAlias: string): Promise<LikeC4View[]> {
    return this.viewRepository.find({
      where: { systemAlias },
      order: {
        viewType: 'ASC',
        displayOrder: 'ASC',
        viewName: 'ASC',
      },
    });
  }

  /**
   * Get views by system alias and type
   */
  async getViewsBySystemAndType(
    systemAlias: string,
    viewType: ViewType
  ): Promise<LikeC4View[]> {
    return this.viewRepository.find({
      where: { 
        systemAlias,
        viewType,
        isActive: true,
      },
      order: {
        displayOrder: 'ASC',
        viewName: 'ASC',
      },
    });
  }

  /**
   * Get view by ID
   */
  async getViewById(id: string): Promise<LikeC4View | null> {
    return this.viewRepository.findOne({
      where: { id },
    });
  }

  /**
   * Get view by system alias, type and name
   */
  async getViewByName(
    systemAlias: string,
    viewType: ViewType,
    viewName: string
  ): Promise<LikeC4View | null> {
    return this.viewRepository.findOne({
      where: {
        systemAlias,
        viewType,
        viewName,
      },
    });
  }

  /**
   * Create new view
   */
  async createView(viewData: Partial<LikeC4View>): Promise<LikeC4View> {
    // Validate required fields
    if (!viewData.systemAlias || !viewData.viewType || !viewData.viewName) {
      throw new Error('systemAlias, viewType, and viewName are required');
    }

    // Check if view already exists
    const existing = await this.getViewByName(
      viewData.systemAlias,
      viewData.viewType,
      viewData.viewName
    );

    if (existing) {
      throw new Error(
        `View '${viewData.viewName}' already exists for system '${viewData.systemAlias}' with type '${viewData.viewType}'`
      );
    }

    const view = this.viewRepository.create(viewData);
    return this.viewRepository.save(view);
  }

  /**
   * Bulk create views
   */
  async bulkCreateViews(viewsData: Partial<LikeC4View>[]): Promise<{
    created: LikeC4View[];
    errors: Array<{ data: Partial<LikeC4View>; error: string }>;
  }> {
    const created: LikeC4View[] = [];
    const errors: Array<{ data: Partial<LikeC4View>; error: string }> = [];

    for (const viewData of viewsData) {
      try {
        const view = await this.createView(viewData);
        created.push(view);
      } catch (error: any) {
        errors.push({
          data: viewData,
          error: error.message,
        });
      }
    }

    return { created, errors };
  }

  /**
   * Update view
   */
  async updateView(
    id: string,
    updateData: Partial<LikeC4View>
  ): Promise<LikeC4View | null> {
    const view = await this.getViewById(id);

    if (!view) {
      return null;
    }

    // Don't allow changing the unique constraint fields if they create a conflict
    if (
      updateData.systemAlias ||
      updateData.viewType ||
      updateData.viewName
    ) {
      const systemAlias = updateData.systemAlias || view.systemAlias;
      const viewType = updateData.viewType || view.viewType;
      const viewName = updateData.viewName || view.viewName;

      const existing = await this.getViewByName(systemAlias, viewType, viewName);

      if (existing && existing.id !== id) {
        throw new Error(
          `View '${viewName}' already exists for system '${systemAlias}' with type '${viewType}'`
        );
      }
    }

    Object.assign(view, updateData);
    view.updatedAt = new Date();

    return this.viewRepository.save(view);
  }

  /**
   * Delete view
   */
  async deleteView(id: string): Promise<boolean> {
    const result = await this.viewRepository.delete(id);
    return result.affected ? result.affected > 0 : false;
  }

  /**
   * Get grouped views by system and type
   */
  async getGroupedViews(): Promise<{
    [systemAlias: string]: {
      logical: LikeC4View[];
      deployment: LikeC4View[];
    };
  }> {
    const views = await this.getActiveViews();
    
    const grouped: {
      [systemAlias: string]: {
        logical: LikeC4View[];
        deployment: LikeC4View[];
      };
    } = {};

    views.forEach(view => {
      if (!grouped[view.systemAlias]) {
        grouped[view.systemAlias] = {
          logical: [],
          deployment: [],
        };
      }

      if (view.viewType === 'logical') {
        grouped[view.systemAlias].logical.push(view);
      } else {
        grouped[view.systemAlias].deployment.push(view);
      }
    });

    return grouped;
  }

  /**
   * Validate view configuration
   */
  validateView(view: Partial<LikeC4View>): string[] {
    const errors: string[] = [];

    if (!view.systemAlias) {
      errors.push('systemAlias is required');
    }

    if (!view.viewType) {
      errors.push('viewType is required');
    } else if (!['logical', 'deployment'].includes(view.viewType)) {
      errors.push('viewType must be "logical" or "deployment"');
    }

    if (!view.viewName) {
      errors.push('viewName is required');
    }

    if (!view.title) {
      errors.push('title is required');
    }

    // Validate type-specific fields
    if (view.viewType === 'logical') {
      if (!view.rootElementAlias) {
        errors.push('rootElementAlias is required for logical views');
      }
      if (!view.includeElements || view.includeElements.length === 0) {
        errors.push('includeElements must have at least one element for logical views');
      }
    }

    if (view.viewType === 'deployment') {
      if (!view.rootDeploymentNodeAlias) {
        errors.push('rootDeploymentNodeAlias is required for deployment views');
      }
      if (!view.includeDeploymentNodes || view.includeDeploymentNodes.length === 0) {
        errors.push('includeDeploymentNodes must have at least one node for deployment views');
      }
    }

    return errors;
  }

  /**
   * Create logical view (without elements)
   */
  async createLogicalView(viewData: Partial<LikeC4View>): Promise<LikeC4View> {
    // Validate required fields
    if (!viewData.systemAlias || !viewData.viewName || !viewData.title) {
      throw new Error('systemAlias, viewName, and title are required');
    }

    // Reject if includeElements or includeDeploymentNodes are provided
    if (viewData.includeElements || viewData.includeDeploymentNodes) {
      throw new Error('includeElements and includeDeploymentNodes should not be provided when creating view. Use separate APIs to add them.');
    }

    // Check if view already exists
    const existing = await this.getViewByName(
      viewData.systemAlias,
      'logical',
      viewData.viewName
    );

    if (existing) {
      throw new Error(
        `View '${viewData.viewName}' already exists for system '${viewData.systemAlias}' with type 'logical'`
      );
    }

    const view = this.viewRepository.create({
      ...viewData,
      viewType: 'logical',
      includeElements: [], // Initialize empty
    });

    return this.viewRepository.save(view);
  }

  /**
   * Create deployment view (without deployment nodes)
   */
  async createDeploymentView(viewData: Partial<LikeC4View>): Promise<LikeC4View> {
    // Validate required fields
    if (!viewData.systemAlias || !viewData.viewName || !viewData.title) {
      throw new Error('systemAlias, viewName, and title are required');
    }

    // Reject if includeElements or includeDeploymentNodes are provided
    if (viewData.includeElements || viewData.includeDeploymentNodes) {
      throw new Error('includeElements and includeDeploymentNodes should not be provided when creating view. Use separate APIs to add them.');
    }

    // Check if view already exists
    const existing = await this.getViewByName(
      viewData.systemAlias,
      'deployment',
      viewData.viewName
    );

    if (existing) {
      throw new Error(
        `View '${viewData.viewName}' already exists for system '${viewData.systemAlias}' with type 'deployment'`
      );
    }

    const view = this.viewRepository.create({
      ...viewData,
      viewType: 'deployment',
      includeDeploymentNodes: [], // Initialize empty
    });

    return this.viewRepository.save(view);
  }

  /**
   * Helper: Validate element exists
   * Just validate, don't return full path (will be resolved at render time)
   */
  async validateElementExists(elementAlias: string): Promise<void> {
    if (!this.elementRepository) {
      throw new Error('Element repository not initialized');
    }

    const element = await this.elementRepository.findOne({
      where: { alias: elementAlias },
    });

    if (!element) {
      throw new Error(`Element with alias '${elementAlias}' not found`);
    }
  }

  /**
   * Helper: Validate deployment node exists
   * Just validate, don't return path (will be resolved at render time)
   */
  async validateDeploymentNodeExists(nodeAlias: string): Promise<void> {
    if (!this.deploymentNodeRepository) {
      throw new Error('Deployment node repository not initialized');
    }

    const node = await this.deploymentNodeRepository.findOne({
      where: { alias: nodeAlias },
    });

    if (!node) {
      throw new Error(`Deployment node with alias '${nodeAlias}' not found`);
    }
  }

  /**
   * Add elements to logical view
   * Stores only aliases, full paths will be resolved at render time
   */
  async addElementsToView(
    viewId: string,
    elementAliases: string[]
  ): Promise<LikeC4View> {
    const view = await this.getViewById(viewId);

    if (!view) {
      throw new Error(`View with id '${viewId}' not found`);
    }

    if (view.viewType !== 'logical') {
      throw new Error('Can only add elements to logical views');
    }

    // Validate all elements exist
    for (const alias of elementAliases) {
      try {
        await this.validateElementExists(alias);
      } catch (error: any) {
        throw new Error(`Failed to validate element '${alias}': ${error.message}`);
      }
    }

    // Merge with existing elements (avoid duplicates) - store only aliases
    const existingElements = view.includeElements || [];
    const updatedElements = [...new Set([...existingElements, ...elementAliases])];

    view.includeElements = updatedElements;
    view.updatedAt = new Date();

    return this.viewRepository.save(view);
  }

  /**
   * Remove element from logical view
   */
  async removeElementFromView(
    viewId: string,
    elementAlias: string
  ): Promise<LikeC4View> {
    const view = await this.getViewById(viewId);

    if (!view) {
      throw new Error(`View with id '${viewId}' not found`);
    }

    if (view.viewType !== 'logical') {
      throw new Error('Can only remove elements from logical views');
    }

    if (!view.includeElements || view.includeElements.length === 0) {
      throw new Error('No elements in this view to remove');
    }

    // Filter out the element by alias
    view.includeElements = view.includeElements.filter(e => e !== elementAlias);
    view.updatedAt = new Date();

    return this.viewRepository.save(view);
  }

  /**
   * Add deployment nodes to deployment view
   * Stores only aliases, full paths will be resolved at render time
   */
  async addDeploymentNodesToView(
    viewId: string,
    nodeAliases: string[]
  ): Promise<LikeC4View> {
    const view = await this.getViewById(viewId);

    if (!view) {
      throw new Error(`View with id '${viewId}' not found`);
    }

    if (view.viewType !== 'deployment') {
      throw new Error('Can only add deployment nodes to deployment views');
    }

    // Validate all nodes exist
    for (const alias of nodeAliases) {
      try {
        await this.validateDeploymentNodeExists(alias);
      } catch (error: any) {
        throw new Error(`Failed to validate deployment node '${alias}': ${error.message}`);
      }
    }

    // Merge with existing nodes (avoid duplicates) - store only aliases
    const existingNodes = view.includeDeploymentNodes || [];
    const updatedNodes = [...new Set([...existingNodes, ...nodeAliases])];

    view.includeDeploymentNodes = updatedNodes;
    view.updatedAt = new Date();

    return this.viewRepository.save(view);
  }

  /**
   * Remove deployment node from deployment view
   */
  async removeDeploymentNodeFromView(
    viewId: string,
    nodeAlias: string
  ): Promise<LikeC4View> {
    const view = await this.getViewById(viewId);

    if (!view) {
      throw new Error(`View with id '${viewId}' not found`);
    }

    if (view.viewType !== 'deployment') {
      throw new Error('Can only remove deployment nodes from deployment views');
    }

    if (!view.includeDeploymentNodes || view.includeDeploymentNodes.length === 0) {
      throw new Error('No deployment nodes in this view to remove');
    }

    // Filter out the node by alias
    view.includeDeploymentNodes = view.includeDeploymentNodes.filter(n => n !== nodeAlias);
    view.updatedAt = new Date();

    return this.viewRepository.save(view);
  }
}
