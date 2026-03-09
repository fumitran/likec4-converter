import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
} from 'typeorm';
import { SpecificationType, SpecificationStyle, SpecificationProperties } from '../types';

@Entity({ name: 'likec4_specifications' })
@Unique(['specType', 'name'])
@Index(['specType'])
@Index(['name'])
export class LikeC4Specification {
  @PrimaryColumn({
    type: 'varchar',
    length: 255,
    default: () => "gen_random_uuid()::text",
  })
  id: string;

  @Column({ 
    type: 'varchar', 
    length: 50,
    name: 'spec_type'
  })
  specType: SpecificationType;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'jsonb', nullable: true })
  style?: SpecificationStyle;

  @Column({ type: 'jsonb', default: () => `'{}'` })
  properties: SpecificationProperties;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @Column({ type: 'int', nullable: true, name: 'display_order' })
  displayOrder?: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true, name: 'updated_by' })
  updatedBy?: string;
}
