import * as fs from 'fs';
import * as path from 'path';

export class FileWriter {
  private basePath: string;

  constructor(basePath: string = process.env.C4_OUTPUT_PATH || './Likec4Mono') {
    this.basePath = basePath;
  }

  async writeFile(systemCode: string, fileName: string, content: string): Promise<void> {
    const dirPath = path.join(this.basePath, `s_${systemCode}`);
    
    // Create directory if it doesn't exist
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }

    const filePath = path.join(dirPath, fileName);
    fs.writeFileSync(filePath, content, 'utf-8');
  }

  async writeModelFile(systemCode: string, content: string): Promise<void> {
    await this.writeFile(systemCode, `${systemCode}._a.model.c4`, content);
  }

  async writeLogicalFile(systemCode: string, content: string): Promise<void> {
    await this.writeFile(systemCode, `${systemCode}._c.logical.c4`, content);
  }

  async writeLogicalViewFile(systemCode: string, content: string): Promise<void> {
    await this.writeFile(systemCode, `${systemCode}._k.logical_view.c4`, content);
  }

  async writeDeploymentFile(systemCode: string, content: string): Promise<void> {
    await this.writeFile(systemCode, `${systemCode}._e.deployment.c4`, content);
  }

  /**
   * Write <system>.deployment.c4 file for a specific system
   * Alias for writeDeploymentFile for better clarity
   */
  async writeSystemDeploymentFile(systemCode: string, content: string): Promise<void> {
    await this.writeDeploymentFile(systemCode, content);
  }

  async writeDeploymentViewFile(systemCode: string, content: string): Promise<void> {
    await this.writeFile(systemCode, `${systemCode}._s.deployment_view.c4`, content);
  }

  /**
   * Write common.deployment.c4 file to the root of Likec4Mono
   * This file contains the infrastructure skeleton (nodes without instance_of)
   */
  async writeCommonDeploymentFile(content: string): Promise<void> {
    // Ensure base directory exists
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }

    const filePath = path.join(this.basePath, 'common.deployment.c4');
    fs.writeFileSync(filePath, content, 'utf-8');
  }
}
