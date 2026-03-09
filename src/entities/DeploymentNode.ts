import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';

@Entity({ name: 'deployment_nodes' })
export class DeploymentNode {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    type: 'varchar',
    length: 100,
    unique: true,
  })
  alias: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  title?: string;

  @Column({ name: 'node_type', type: 'varchar', length: 50, nullable: true })
  nodeType?: string; // Value from likec4_specifications where spec_type = 'deploymentNode'

  @Column({ name: 'system_alias', type: 'varchar', length: 50, nullable: true })
  systemAlias?: string; // System alias extracted from instance_of (e.g., 'bpm', 'ecm', 'mft')

  @Column({ name: 'parent_alias', type: 'varchar', nullable: true })
  parentAlias?: string;

  @ManyToOne(() => DeploymentNode, (node) => node.children, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'parent_alias', referencedColumnName: 'alias' })
  parent?: DeploymentNode;

  @OneToMany(() => DeploymentNode, (node) => node.parent, { createForeignKeyConstraints: false })
  children?: DeploymentNode[];

  @Column({ name: 'alias_path', type: 'varchar', length: 1000, nullable: true })
  aliasPath?: string;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;

  @Column({ name: 'instance_of', type: 'varchar', length: 255, nullable: true })
  instanceOf?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column('text', { array: true, nullable: true })
  tags?: string[];

  @Column({ type: 'varchar', length: 50, default: 'active' })
  status: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  updated_by?: string;

  /**
   * Build alias_path before insert/update
   * Note: This is a backup. The database trigger should handle this,
   * but we keep it here for cases where trigger might not run
   */
  @BeforeInsert()
  @BeforeUpdate()
  async generateAliasPath() {
    // Only generate if parent is loaded and alias_path is not set
    if (this.parent && !this.aliasPath) {
      const parentPath = this.parent.aliasPath || this.parent.alias;
      this.aliasPath = `${parentPath}/${this.alias}`;
    } else if (!this.parentAlias && !this.aliasPath) {
      this.aliasPath = this.alias;
    }
  }
}

/**
 * Node status enum
 * Note: node_type values should come from likec4_specifications table
 * where spec_type = 'deploymentNode'
 * 
 * Example node types: environment, zone, vm, kubernetes, docker, server, cluster
 */
export enum DeploymentNodeStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  PLANNED = 'planned',
}
