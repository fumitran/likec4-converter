import { ElementType, EntityStatus } from '../types';
import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { Relationship } from './Relationship';

@Entity({ name: 'elements' })
export class Element {
  @PrimaryColumn({
    type: 'varchar',
    length: 255,
    default: () => "gen_random_uuid()::text",
  })
  id: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  code?: string;

  @Column({ name: 'name_display', type: 'varchar', length: 255 })
  nameDisplay: string;

  @Column({ type: 'enum', enum: ElementType })
  type: ElementType;

  @Column({ type: 'varchar', length: 255, nullable: true })
  parent_alias?: string;

  @ManyToOne('Element')
  @JoinColumn({ name: 'parent_alias' })
  parent?: Element;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'enum', enum: EntityStatus, default: EntityStatus.PLANNED })
  status: EntityStatus;

  @Column('text', { array: true, nullable: true })
  tags?: string[];

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  updated_by?: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  alias?: string;

  @OneToMany(() => Relationship, (rel) => rel.source)
  outgoingRelationships?: Relationship[];

  @OneToMany(() => Relationship, (rel) => rel.target)
  incomingRelationships?: Relationship[];
}
