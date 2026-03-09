import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
} from 'typeorm';

export type ViewType = 'logical' | 'deployment';
export type AutoLayout = 'BottomTop' | 'LeftRight' | 'TopBottom' | 'RightLeft';

@Entity({ name: 'views' })
@Unique(['systemAlias', 'viewType', 'viewName'])
@Index(['systemAlias'])
@Index(['viewType'])
export class LikeC4View {
  @PrimaryColumn({
    type: 'varchar',
    length: 255,
    default: () => "gen_random_uuid()::text",
  })
  id: string;

  @Column({ 
    type: 'varchar', 
    length: 50,
    name: 'system_alias'
  })
  systemAlias: string;

  @Column({ 
    type: 'varchar', 
    length: 20,
    name: 'view_type'
  })
  viewType: ViewType;

  @Column({ 
    type: 'varchar', 
    length: 100,
    name: 'view_name'
  })
  viewName: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  // For Logical View
  @Column({ 
    type: 'varchar', 
    length: 255, 
    nullable: true,
    name: 'root_element_alias'
  })
  rootElementAlias?: string;

  @Column({ 
    type: 'text', 
    array: true, 
    nullable: true,
    name: 'include_elements'
  })
  includeElements?: string[];

  // For Deployment View
  @Column({ 
    type: 'varchar', 
    length: 255, 
    nullable: true,
    name: 'root_deployment_node_alias'
  })
  rootDeploymentNodeAlias?: string;

  @Column({ 
    type: 'text', 
    array: true, 
    nullable: true,
    name: 'include_deployment_nodes'
  })
  includeDeploymentNodes?: string[];

  // Common
  @Column({ 
    type: 'varchar', 
    length: 50, 
    nullable: true,
    name: 'auto_layout'
  })
  autoLayout?: AutoLayout;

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
