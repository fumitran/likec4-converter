import { Repository } from 'typeorm';
import { LikeC4Specification } from '../entities/LikeC4Specification';
import { SpecificationType, SpecificationStyle, SpecificationProperties } from '../types';
import { LikeC4SpecificationValidator, ValidationResult } from '../validators/LikeC4SpecificationValidator';

export interface CreateLikeC4SpecificationDTO {
  specType: SpecificationType;
  name: string;
  description?: string;
  style?: SpecificationStyle;
  properties?: SpecificationProperties;
  displayOrder?: number;
}

export interface UpdateLikeC4SpecificationDTO {
  name?: string;
  description?: string;
  style?: SpecificationStyle;
  properties?: SpecificationProperties;
  isActive?: boolean;
  displayOrder?: number;
}

/**
 * Service for managing LikeC4 specifications (CRUD operations)
 */
export class LikeC4SpecificationService {
  constructor(private specRepository: Repository<LikeC4Specification>) {}

  /**
   * Get all specifications
   */
  async findAll(filters?: {
    specType?: SpecificationType;
    isActive?: boolean;
  }): Promise<LikeC4Specification[]> {
    const query = this.specRepository.createQueryBuilder('spec');

    if (filters?.specType) {
      query.andWhere('spec.specType = :specType', { specType: filters.specType });
    }

    if (filters?.isActive !== undefined) {
      query.andWhere('spec.isActive = :isActive', { isActive: filters.isActive });
    }

    query.orderBy('spec.specType', 'ASC')
         .addOrderBy('spec.displayOrder', 'ASC', 'NULLS LAST')
         .addOrderBy('spec.name', 'ASC');

    return query.getMany();
  }

  /**
   * Get specification by ID
   */
  async findById(id: string): Promise<LikeC4Specification | null> {
    return this.specRepository.findOne({ where: { id } });
  }

  /**
   * Get specification by type and name
   */
  async findByTypeAndName(
    specType: SpecificationType, 
    name: string
  ): Promise<LikeC4Specification | null> {
    return this.specRepository.findOne({ 
      where: { specType, name } 
    });
  }

  /**
   * Create new specification with validation
   */
  async create(dto: CreateLikeC4SpecificationDTO): Promise<{
    success: boolean;
    data?: LikeC4Specification;
    validation?: ValidationResult;
  }> {
    // Validate before create
    const validation = LikeC4SpecificationValidator.validate(dto);
    if (!validation.valid) {
      return { success: false, validation };
    }

    // Check if already exists
    const existing = await this.findByTypeAndName(dto.specType, dto.name);
    if (existing) {
      return {
        success: false,
        validation: {
          valid: false,
          errors: [`Specification with type '${dto.specType}' and name '${dto.name}' already exists`],
        },
      };
    }

    // Create specification
    const spec = this.specRepository.create({
      specType: dto.specType,
      name: dto.name,
      description: dto.description,
      style: dto.style,
      properties: dto.properties || {},
      displayOrder: dto.displayOrder,
      isActive: true,
    });

    const saved = await this.specRepository.save(spec);

    return {
      success: true,
      data: saved,
    };
  }

  /**
   * Update specification with validation
   */
  async update(
    id: string, 
    dto: UpdateLikeC4SpecificationDTO
  ): Promise<{
    success: boolean;
    data?: LikeC4Specification;
    validation?: ValidationResult;
  }> {
    const spec = await this.findById(id);
    if (!spec) {
      return {
        success: false,
        validation: {
          valid: false,
          errors: [`Specification with id '${id}' not found`],
        },
      };
    }

    // Validate if name is being changed
    if (dto.name) {
      const validation = LikeC4SpecificationValidator.validate({
        specType: spec.specType,
        name: dto.name,
        style: dto.style || spec.style,
        properties: dto.properties || spec.properties,
      });

      if (!validation.valid) {
        return { success: false, validation };
      }

      // Check name uniqueness if changed
      if (dto.name !== spec.name) {
        const existing = await this.findByTypeAndName(spec.specType, dto.name);
        if (existing) {
          return {
            success: false,
            validation: {
              valid: false,
              errors: [`Specification with type '${spec.specType}' and name '${dto.name}' already exists`],
            },
          };
        }
      }
    }

    // Update fields
    if (dto.name !== undefined) spec.name = dto.name;
    if (dto.description !== undefined) spec.description = dto.description;
    if (dto.style !== undefined) spec.style = dto.style;
    if (dto.properties !== undefined) spec.properties = dto.properties;
    if (dto.isActive !== undefined) spec.isActive = dto.isActive;
    if (dto.displayOrder !== undefined) spec.displayOrder = dto.displayOrder;

    const updated = await this.specRepository.save(spec);

    return {
      success: true,
      data: updated,
    };
  }

  /**
   * Delete specification (soft delete by setting isActive = false)
   */
  async delete(id: string, hardDelete: boolean = false): Promise<{
    success: boolean;
    message?: string;
  }> {
    const spec = await this.findById(id);
    if (!spec) {
      return {
        success: false,
        message: `Specification with id '${id}' not found`,
      };
    }

    if (hardDelete) {
      await this.specRepository.remove(spec);
      return {
        success: true,
        message: 'Specification permanently deleted',
      };
    } else {
      spec.isActive = false;
      await this.specRepository.save(spec);
      return {
        success: true,
        message: 'Specification deactivated',
      };
    }
  }

  /**
   * Bulk create specifications
   */
  async bulkCreate(dtos: CreateLikeC4SpecificationDTO[]): Promise<{
    success: boolean;
    created: number;
    errors: Array<{ index: number; errors: string[] }>;
  }> {
    const errors: Array<{ index: number; errors: string[] }> = [];
    let created = 0;

    for (let i = 0; i < dtos.length; i++) {
      const result = await this.create(dtos[i]);
      if (result.success) {
        created++;
      } else if (result.validation) {
        errors.push({ index: i, errors: result.validation.errors });
      }
    }

    return {
      success: errors.length === 0,
      created,
      errors,
    };
  }

  /**
   * Get specifications grouped by type
   */
  async findGroupedByType(): Promise<Record<SpecificationType, LikeC4Specification[]>> {
    const specs = await this.findAll({ isActive: true });

    return {
      [SpecificationType.ELEMENT]: specs.filter(s => s.specType === SpecificationType.ELEMENT),
      [SpecificationType.DEPLOYMENT_NODE]: specs.filter(s => s.specType === SpecificationType.DEPLOYMENT_NODE),
      [SpecificationType.RELATIONSHIP]: specs.filter(s => s.specType === SpecificationType.RELATIONSHIP),
      [SpecificationType.TAG]: specs.filter(s => s.specType === SpecificationType.TAG),
    };
  }
}
