import { Repository, IsNull } from 'typeorm';
import { Relationship } from '../entities/Relationship';
import { Element } from '../entities/Element';

/**
 * Service for managing Relationships
 */
export class RelationshipService {
  constructor(
    private relationshipRepository: Repository<Relationship>,
    private elementRepository: Repository<Element>
  ) {}

  /**
   * Get all relationships
   */
  async getAllRelationships(): Promise<Relationship[]> {
    return this.relationshipRepository.find({
      relations: ['source', 'target'],
      order: {
        source_alias: 'ASC',
        target_alias: 'ASC',
      },
    });
  }

  /**
   * Get relationships by status
   */
  async getRelationshipsByStatus(status: string): Promise<Relationship[]> {
    return this.relationshipRepository.find({
      where: { status },
      relations: ['source', 'target'],
      order: {
        source_alias: 'ASC',
        target_alias: 'ASC',
      },
    });
  }

  /**
   * Get relationships by type
   */
  async getRelationshipsByType(type: string): Promise<Relationship[]> {
    return this.relationshipRepository.find({
      where: { type },
      relations: ['source', 'target'],
      order: {
        source_alias: 'ASC',
        target_alias: 'ASC',
      },
    });
  }

  /**
   * Get relationship by ID
   */
  async getRelationshipById(id: string): Promise<Relationship | null> {
    return this.relationshipRepository.findOne({
      where: { id },
      relations: ['source', 'target'],
    });
  }

  /**
   * Get relationships by source alias
   */
  async getRelationshipsBySource(sourceAlias: string): Promise<Relationship[]> {
    return this.relationshipRepository.find({
      where: { source_alias: sourceAlias },
      relations: ['source', 'target'],
      order: {
        target_alias: 'ASC',
      },
    });
  }

  /**
   * Get relationships by target alias
   */
  async getRelationshipsByTarget(targetAlias: string): Promise<Relationship[]> {
    return this.relationshipRepository.find({
      where: { target_alias: targetAlias },
      relations: ['source', 'target'],
      order: {
        source_alias: 'ASC',
      },
    });
  }

  /**
   * Get relationships by source and/or target
   */
  async getRelationshipsBySourceAndTarget(
    sourceAlias?: string,
    targetAlias?: string
  ): Promise<Relationship[]> {
    const where: any = {};
    
    if (sourceAlias) {
      where.source_alias = sourceAlias;
    }
    
    if (targetAlias) {
      where.target_alias = targetAlias;
    }

    return this.relationshipRepository.find({
      where,
      relations: ['source', 'target'],
      order: {
        source_alias: 'ASC',
        target_alias: 'ASC',
      },
    });
  }

  /**
   * Get relationships by source system alias
   */
  async getRelationshipsBySourceSystemAlias(
    sourceSystemAlias: string
  ): Promise<Relationship[]> {
    return this.relationshipRepository.find({
      where: { source_system_alias: sourceSystemAlias },
      relations: ['source', 'target'],
      order: {
        source_alias: 'ASC',
        target_alias: 'ASC',
      },
    });
  }

  /**
   * Get grouped relationships by source
   */
  async getGroupedRelationships(): Promise<{
    [sourceAlias: string]: Relationship[];
  }> {
    const relationships = await this.getAllRelationships();
    
    const grouped: { [sourceAlias: string]: Relationship[] } = {};

    relationships.forEach(rel => {
      if (!grouped[rel.source_alias]) {
        grouped[rel.source_alias] = [];
      }
      grouped[rel.source_alias].push(rel);
    });

    return grouped;
  }

  /**
   * Check if element exists by alias
   */
  private async elementExists(alias: string): Promise<boolean> {
    const element = await this.elementRepository.findOne({
      where: { alias },
    });
    return element !== null;
  }

  /**
   * Get relationship by source and target
   */
  private async getRelationshipBySourceAndTarget(
    sourceAlias: string,
    targetAlias: string | null
  ): Promise<Relationship | null> {
    return this.relationshipRepository.findOne({
      where: {
        source_alias: sourceAlias,
        target_alias: targetAlias === null ? IsNull() : targetAlias,
      },
    });
  }

  /**
   * Create new relationship
   */
  async createRelationship(
    relationshipData: Partial<Relationship>
  ): Promise<Relationship> {
    // Validate required fields
    const errors = this.validateRelationship(relationshipData);
    if (errors.length > 0) {
      throw new Error(errors.join(', '));
    }

    // Check if source element exists
    const sourceExists = await this.elementExists(relationshipData.source_alias!);
    if (!sourceExists) {
      throw new Error(
        `Source element with alias '${relationshipData.source_alias}' not found`
      );
    }

    // Check if target element exists (if target_alias is provided)
    if (relationshipData.target_alias) {
      const targetExists = await this.elementExists(relationshipData.target_alias);
      if (!targetExists) {
        throw new Error(
          `Target element with alias '${relationshipData.target_alias}' not found`
        );
      }

      // Check for self-reference
      if (relationshipData.source_alias === relationshipData.target_alias) {
        throw new Error('Source and target cannot be the same element');
      }
    }

    // Check if relationship already exists
    const existing = await this.getRelationshipBySourceAndTarget(
      relationshipData.source_alias!,
      relationshipData.target_alias || null
    );

    if (existing) {
      throw new Error(
        `Relationship from '${relationshipData.source_alias}' to '${relationshipData.target_alias || 'external'}' already exists`
      );
    }

    // Set default status if not provided
    if (!relationshipData.status) {
      relationshipData.status = 'plan';
    }

    const relationship = this.relationshipRepository.create(relationshipData);
    return this.relationshipRepository.save(relationship);
  }

  /**
   * Bulk create relationships
   */
  async bulkCreateRelationships(
    relationshipsData: Partial<Relationship>[]
  ): Promise<{
    created: Relationship[];
    errors: Array<{ data: Partial<Relationship>; error: string }>;
  }> {
    const created: Relationship[] = [];
    const errors: Array<{ data: Partial<Relationship>; error: string }> = [];

    for (const relationshipData of relationshipsData) {
      try {
        const relationship = await this.createRelationship(relationshipData);
        created.push(relationship);
      } catch (error: any) {
        errors.push({
          data: relationshipData,
          error: error.message,
        });
      }
    }

    return { created, errors };
  }

  /**
   * Update relationship
   */
  async updateRelationship(
    id: string,
    updateData: Partial<Relationship>
  ): Promise<Relationship | null> {
    const relationship = await this.getRelationshipById(id);

    if (!relationship) {
      return null;
    }

    // Don't allow changing the unique constraint fields if they create a conflict
    if (updateData.source_alias || updateData.target_alias !== undefined) {
      const sourceAlias = updateData.source_alias || relationship.source_alias;
      const targetAlias = updateData.target_alias !== undefined 
        ? updateData.target_alias 
        : relationship.target_alias;

      // Check for self-reference if both are provided
      if (sourceAlias && targetAlias && sourceAlias === targetAlias) {
        throw new Error('Source and target cannot be the same element');
      }

      // Check if source element exists
      if (updateData.source_alias) {
        const sourceExists = await this.elementExists(sourceAlias);
        if (!sourceExists) {
          throw new Error(
            `Source element with alias '${sourceAlias}' not found`
          );
        }
      }

      // Check if target element exists
      if (updateData.target_alias !== undefined && targetAlias) {
        const targetExists = await this.elementExists(targetAlias);
        if (!targetExists) {
          throw new Error(
            `Target element with alias '${targetAlias}' not found`
          );
        }
      }

      // Check for conflicts
      const existing = await this.getRelationshipBySourceAndTarget(
        sourceAlias,
        targetAlias
      );

      if (existing && existing.id !== id) {
        throw new Error(
          `Relationship from '${sourceAlias}' to '${targetAlias || 'external'}' already exists`
        );
      }
    }

    Object.assign(relationship, updateData);
    relationship.updatedAt = new Date();

    return this.relationshipRepository.save(relationship);
  }

  /**
   * Delete relationship
   */
  async deleteRelationship(id: string): Promise<boolean> {
    const result = await this.relationshipRepository.delete(id);
    return result.affected ? result.affected > 0 : false;
  }

  /**
   * Validate relationship data
   */
  validateRelationship(relationship: Partial<Relationship>): string[] {
    const errors: string[] = [];

    if (!relationship.source_alias) {
      errors.push('source_alias is required');
    }

    if (!relationship.type) {
      errors.push('type is required');
    }

    return errors;
  }
}
