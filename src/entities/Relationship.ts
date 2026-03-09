import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Check,
  Unique,
} from 'typeorm';
import { Element } from './Element';

@Entity({ name: 'relationships' })
@Check(`"target_alias" IS NULL OR "source_alias" <> "target_alias"`)
@Unique(['source_alias', 'target_alias'])
export class Relationship {
  @PrimaryColumn({
    type: 'varchar',
    length: 255,
    default: () => "gen_random_uuid()::text",
  })
  id: string;

  @ManyToOne(() => Element, (element) => element.outgoingRelationships)
  @JoinColumn({ name: 'source_alias', referencedColumnName: 'alias' })
  source: Element;
  
  @Column({ type: 'varchar', length: 255 })
  source_alias: string;

  @ManyToOne(() => Element, (element) => element.incomingRelationships)
  @JoinColumn({ name: 'target_alias', referencedColumnName: 'alias' })
  target: Element;
  
  @Column({ type: 'varchar', length: 255, nullable: true })
  target_alias: string;
  
  @Column({ type: 'varchar', length: 255 })
  type: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  title?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'varchar', length: 50, default: () => `'active'` })
  status: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column('text', { array: true, nullable: true })
  tags?: string[];

  @Column({ type: 'jsonb', default: () => `'{}'` })
  properties: Record<string, any>;

  @Column('text', { array: true, nullable: true })
  deployment_path?: string[];

  @Column({ type: 'varchar', length: 255, nullable: false })
  source_system_alias?: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  updated_by?: string;
}
