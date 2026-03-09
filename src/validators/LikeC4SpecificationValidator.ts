import { SpecificationType, SpecificationStyle, SpecificationProperties } from '../types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export class LikeC4SpecificationValidator {
  /**
   * Validate complete specification before save
   */
  static validate(spec: {
    specType: SpecificationType;
    name: string;
    style?: SpecificationStyle;
    properties?: SpecificationProperties;
  }): ValidationResult {
    const errors: string[] = [];

    // Validate spec type
    if (!Object.values(SpecificationType).includes(spec.specType)) {
      errors.push(`Invalid spec_type: ${spec.specType}. Must be one of: ${Object.values(SpecificationType).join(', ')}`);
    }

    // Validate name
    if (!spec.name || spec.name.trim().length === 0) {
      errors.push('Name is required');
    }

    if (spec.name && !/^[a-zA-Z0-9_-]+$/.test(spec.name)) {
      errors.push('Name can only contain alphanumeric characters, hyphens, and underscores');
    }

    // Type-specific validations
    switch (spec.specType) {
      case SpecificationType.ELEMENT:
        this.validateElement(spec, errors);
        break;
      case SpecificationType.DEPLOYMENT_NODE:
        this.validateDeploymentNode(spec, errors);
        break;
      case SpecificationType.RELATIONSHIP:
        this.validateRelationship(spec, errors);
        break;
      case SpecificationType.TAG:
        this.validateTag(spec, errors);
        break;
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate element specification
   */
  private static validateElement(
    spec: { style?: SpecificationStyle; properties?: SpecificationProperties },
    errors: string[]
  ): void {
    if (!spec.style) {
      errors.push('Element must have style definition');
      return;
    }

    // Validate color
    if (spec.style.color) {
      const validColors = [
        'red', 'blue', 'green', 'amber', 'indigo', 'purple', 
        'pink', 'yellow', 'gray', 'slate', 'orange', 'cyan'
      ];
      if (!validColors.includes(spec.style.color) && !spec.style.color.startsWith('#')) {
        errors.push(`Invalid color: ${spec.style.color}. Must be a valid color name or hex code`);
      }
    }

    // Validate shape
    if (spec.style.shape) {
      const validShapes = [
        'rectangle', 'cylinder', 'person', 'queue', 'storage', 'browser', 'mobile'
      ];
      if (!validShapes.includes(spec.style.shape)) {
        errors.push(`Invalid shape: ${spec.style.shape}. Must be one of: ${validShapes.join(', ')}`);
      }
    }

    // Validate icon format
    if (spec.style.icon) {
      const iconPattern = /^(tech:|aws:|azure:|gcp:)[a-zA-Z0-9-_]+$/;
      if (!iconPattern.test(spec.style.icon)) {
        errors.push(`Invalid icon format: ${spec.style.icon}. Must match pattern 'tech:', 'aws:', 'azure:', or 'gcp:' followed by icon name`);
      }
    }
  }

  /**
   * Validate deployment node specification
   */
  private static validateDeploymentNode(
    spec: { style?: SpecificationStyle; properties?: SpecificationProperties },
    errors: string[]
  ): void {
    // DeploymentNode can have style or properties
    if (spec.style) {
      // Validate multiple property
      if (spec.style.multiple !== undefined && typeof spec.style.multiple !== 'boolean') {
        errors.push('Multiple property must be boolean');
      }

      // Validate icon if present
      if (spec.style.icon) {
        const iconPattern = /^(tech:|aws:|azure:|gcp:)[a-zA-Z0-9-_]+$/;
        if (!iconPattern.test(spec.style.icon)) {
          errors.push(`Invalid icon format: ${spec.style.icon}`);
        }
      }
    }

    // Validate properties
    if (spec.properties) {
      // notation and technology should be strings
      if (spec.properties.notation && typeof spec.properties.notation !== 'string') {
        errors.push('Notation must be a string');
      }
      if (spec.properties.technology && typeof spec.properties.technology !== 'string') {
        errors.push('Technology must be a string');
      }
    }
  }

  /**
   * Validate relationship specification
   */
  private static validateRelationship(
    spec: { name: string },
    errors: string[]
  ): void {
    // Relationships typically just need a name
    const validRelTypes = ['sync', 'async', 'http', 'grpc', 'kafka', 'mqtt'];
    if (!validRelTypes.includes(spec.name.toLowerCase())) {
      // Warning, not error - allow custom relationship types
      // errors.push(`Common relationship types are: ${validRelTypes.join(', ')}`);
    }
  }

  /**
   * Validate tag specification
   */
  private static validateTag(
    spec: { name: string },
    errors: string[]
  ): void {
    // Tags just need a valid name
    if (spec.name.includes(' ')) {
      errors.push('Tag name cannot contain spaces');
    }

    if (!spec.name.startsWith('#') && spec.name.length > 0) {
      // Ensure tag name is suitable (no special chars except _)
      const tagPattern = /^[a-zA-Z0-9_-]+$/;
      if (!tagPattern.test(spec.name)) {
        errors.push('Tag name can only contain alphanumeric characters, hyphens, and underscores');
      }
    }
  }

  /**
   * Validate style object structure
   */
  static validateStyle(style: any): ValidationResult {
    const errors: string[] = [];

    if (typeof style !== 'object' || style === null) {
      errors.push('Style must be an object');
      return { valid: false, errors };
    }

    const allowedKeys = ['color', 'shape', 'icon', 'multiple'];
    const styleKeys = Object.keys(style);

    // Check for unknown keys
    styleKeys.forEach(key => {
      if (!allowedKeys.includes(key)) {
        errors.push(`Unknown style property: ${key}`);
      }
    });

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate properties object structure
   */
  static validateProperties(properties: any): ValidationResult {
    const errors: string[] = [];

    if (typeof properties !== 'object' || properties === null) {
      errors.push('Properties must be an object');
      return { valid: false, errors };
    }

    // Properties are flexible, but validate known ones
    if (properties.notation && typeof properties.notation !== 'string') {
      errors.push('notation must be a string');
    }

    if (properties.technology && typeof properties.technology !== 'string') {
      errors.push('technology must be a string');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
