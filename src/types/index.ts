export enum ElementType {
  SYSTEM = 'system',
  CONTAINER = 'container',
  COMPONENT = 'component',
  DATABASE = 'database',
  ACTOR = 'actor',
  GATEWAY = 'gateway',
}

export enum EntityStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  PLANNED = 'planned',
  DEPRECATED = 'deprecated',
}

export interface StructuredDSL {
  [key: string]: any;
}

// Specification types
export enum SpecificationType {
  ELEMENT = 'element',
  DEPLOYMENT_NODE = 'deploymentNode',
  RELATIONSHIP = 'relationship',
  TAG = 'tag',
}

export interface SpecificationStyle {
  color?: string;
  shape?: string;
  icon?: string;
  multiple?: boolean;
}

export interface SpecificationProperties {
  notation?: string;
  technology?: string;
  [key: string]: any;
}
