/**
 * Utility class for formatting C4 DSL strings
 */
export class C4Formatter {
  /**
   * Escape special characters in C4 strings
   */
  static escapeString(str: string | undefined): string {
    if (!str) return '';
    // Replace newlines with \n and escape quotes
    return str.replace(/\n/g, '\\n').replace(/"/g, '\\"');
  }

  /**
   * Format a description with proper line breaks
   */
  static formatDescription(description: string | undefined, indent: string = '            '): string {
    if (!description) return '';
    
    // Split by newlines and join with proper format
    const lines = description.split('\n');
    if (lines.length === 1) {
      return `${indent}description "${this.escapeString(description)}"`;
    }
    
    return `${indent}description "${lines.map(line => this.escapeString(line)).join('\\n')}"`;
  }

  /**
   * Generate a valid C4 identifier from element name
   */
  static toValidIdentifier(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^[0-9]/, '_$&');
  }

  /**
   * Format technology field
   */
  static formatTechnology(technology: string | undefined, indent: string = '            '): string {
    if (!technology) return '';
    return `${indent}technology "${this.escapeString(technology)}"`;
  }

  /**
   * Format tags
   */
  static formatTags(tags: string[] | undefined, indent: string = '            '): string {
    if (!tags || tags.length === 0) return '';
    return tags.map(tag => `${indent}${tag}`).join('\n');
  }

  /**
   * Indent text by specified number of spaces
   */
  static indent(text: string, spaces: number = 4): string {
    const indentation = ' '.repeat(spaces);
    return text.split('\n').map(line => indentation + line).join('\n');
  }
}
