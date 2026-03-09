import { Repository } from 'typeorm';
import { Element } from '../entities/Element';
import { ElementType, EntityStatus } from '../types';

/**
 * Service for Element operations
 */
export class ElementService {
  constructor(private elementRepository: Repository<Element>) {}

  /**
   * Generate alias for element
   */
  generateAlias(type: ElementType, code?: string, nameDisplay?: string): string {
    const base = code || nameDisplay?.toLowerCase().replace(/\s+/g, '_') || 'element';
    const sanitized = base.replace(/[^a-z0-9_-]/gi, '_');
    const timestamp = Date.now().toString(36);
    return `${type}_${sanitized}_${timestamp}`;
  }

  /**
   * Check if alias exists
   */
  async checkAliasExists(alias: string): Promise<boolean> {
    const element = await this.elementRepository.findOne({
      where: { alias },
    });
    return element !== null;
  }

  /**
   * Check if code exists in same context
   */
  async checkCodeExists(code: string, type: ElementType, parent_alias?: string): Promise<boolean> {
    const where: any = { code, type };
    if (parent_alias !== undefined) {
      where.parent_alias = parent_alias;
    }
    
    const element = await this.elementRepository.findOne({ where });
    return element !== null;
  }

  /**
   * Find element by alias
   */
  async findByAlias(alias: string): Promise<Element | null> {
    return await this.elementRepository.findOne({
      where: { alias },
    });
  }

  /**
   * Validate element data
   */
  validateElement(data: Partial<Element>): string[] {
    const errors: string[] = [];

    // Required fields
    if (!data.nameDisplay || data.nameDisplay.trim() === '') {
      errors.push('nameDisplay is required');
    }

    if (!data.type) {
      errors.push('type is required');
    }

    // Validate type enum
    if (data.type && !Object.values(ElementType).includes(data.type)) {
      errors.push(
        `Invalid type '${data.type}'. Must be one of: ${Object.values(ElementType).join(', ')}`
      );
    }

    // Validate status enum
    if (data.status && !Object.values(EntityStatus).includes(data.status)) {
      errors.push(
        `Invalid status '${data.status}'. Must be one of: ${Object.values(EntityStatus).join(', ')}`
      );
    }

    // Business rules for type
    if (data.type === ElementType.SYSTEM) {
      // System must not have parent
      if (data.parent_alias) {
        errors.push('System element cannot have a parent');
      }
      // System must have code
      if (!data.code || data.code.trim() === '') {
        errors.push('System element must have a code');
      }
    } else if (data.type) {
      // Non-system elements must have parent
      if (!data.parent_alias || data.parent_alias.trim() === '') {
        errors.push(`${data.type} element must have a parent_alias`);
      }
    }

    // Validate code format (if provided)
    if (data.code) {
      const codeRegex = /^[a-zA-Z0-9_-]+$/;
      if (!codeRegex.test(data.code)) {
        errors.push('code can only contain letters, numbers, hyphens, and underscores');
      }
    }

    // Validate string lengths
    if (data.nameDisplay && data.nameDisplay.length > 255) {
      errors.push('nameDisplay cannot exceed 255 characters');
    }

    if (data.code && data.code.length > 50) {
      errors.push('code cannot exceed 50 characters');
    }

    if (data.alias && data.alias.length > 255) {
      errors.push('alias cannot exceed 255 characters');
    }

    // Validate tags
    if (data.tags && !Array.isArray(data.tags)) {
      errors.push('tags must be an array');
    }

    return errors;
  }

  /**
   * Create new element
   */
  async createElement(data: Partial<Element>): Promise<Element> {
    // Validate parent exists (if not system)
    if (data.type !== ElementType.SYSTEM && data.parent_alias) {
      const parentExists = await this.findByAlias(data.parent_alias);
      if (!parentExists) {
        throw new Error(`Parent element with alias '${data.parent_alias}' not found`);
      }
    }

    // Generate alias if not provided
    if (!data.alias) {
      data.alias = this.generateAlias(data.type!, data.code, data.nameDisplay);
    }

    // Check alias uniqueness
    const aliasExists = await this.checkAliasExists(data.alias);
    if (aliasExists) {
      throw new Error(`Element with alias '${data.alias}' already exists`);
    }

    // Check code uniqueness (if provided)
    if (data.code) {
      const codeExists = await this.checkCodeExists(
        data.code,
        data.type!,
        data.parent_alias
      );
      if (codeExists) {
        throw new Error(
          `Element with code '${data.code}' already exists in this context`
        );
      }
    }

    // Set default status if not provided
    if (!data.status) {
      data.status = EntityStatus.PLANNED;
    }

    // Create element
    const element = this.elementRepository.create(data);
    return await this.elementRepository.save(element);
  }

  /**
   * Find system element by alias
   */
  async findSystemByAlias(systemAlias: string): Promise<Element | null> {
    return await this.elementRepository.findOne({
      where: { 
        alias: systemAlias, 
        type: ElementType.SYSTEM 
      },
    });
  }

  /**
   * Validate if system exists by alias
   */
  async validateSystemExists(systemAlias: string): Promise<boolean> {
    const system = await this.findSystemByAlias(systemAlias);
    return system !== null;
  }

  /**
   * Find all elements by system alias
   * Returns system element and all its children (containers, components, databases, etc.)
   */
  async findBySystemAlias(systemAlias: string): Promise<{
    system: Element;
    children: Element[];
  }> {
    // Find system element
    const system = await this.findSystemByAlias(systemAlias);

    if (!system) {
      throw new Error(`System with alias '${systemAlias}' not found`);
    }

    // Find all child elements
    const children = await this.elementRepository.find({
      where: { parent_alias: system.alias },
      order: { nameDisplay: 'ASC' },
    });

    return {
      system,
      children,
    };
  }

  /**
   * Find all elements with relationships by system alias
   */
  async findBySystemAliasWithRelations(systemAlias: string): Promise<{
    system: Element;
    children: Element[];
  }> {
    // Find system element
    const system = await this.findSystemByAlias(systemAlias);

    if (!system) {
      throw new Error(`System with alias '${systemAlias}' not found`);
    }

    // Find all child elements with relationships
    const children = await this.elementRepository.find({
      where: { parent_alias: system.alias },
      relations: ['outgoingRelationships', 'incomingRelationships'],
      order: { nameDisplay: 'ASC' },
    });

    return {
      system,
      children,
    };
  }
}
