import { DataSource } from 'typeorm';
import { Element } from '../entities/Element';
import { Relationship } from '../entities/Relationship';
import { LikeC4Specification } from '../entities/LikeC4Specification';
import { DeploymentNode } from '../entities/DeploymentNode';
import { LikeC4View } from '../entities/LikeC4View';
import * as dotenv from 'dotenv';

dotenv.config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  synchronize: false, // Do NOT auto-sync schema in production
  logging: process.env.NODE_ENV === 'development',
  entities: [Element, Relationship, LikeC4Specification, DeploymentNode, LikeC4View],
  subscribers: [],
  migrations: [],
});
