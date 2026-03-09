import { Router } from 'express';
import { ConverterController } from '../controllers/ConverterController';
import { LikeC4SpecificationController } from '../controllers/LikeC4SpecificationController';
import { ElementController } from '../controllers/ElementController';
import { DeploymentNodeController } from '../controllers/DeploymentNodeController';
import { LikeC4ViewController } from '../controllers/LikeC4ViewController';
import { RelationshipController } from '../controllers/RelationshipController';
import { ExcelController } from '../controllers/ExcelController';

const router = Router();
const converterController = new ConverterController();
const likeC4SpecificationController = new LikeC4SpecificationController();
const elementController = new ElementController();
const viewController = new LikeC4ViewController();
const relationshipController = new RelationshipController();
const excelController = new ExcelController();

/**
 * Health check
 */
router.get('/health', converterController.healthCheck);

/**
 * Excel-based file generation endpoints
 * Reads data from data/likec4-all-data.xlsx instead of the database
 */
// Generate common.deployment.c4 from "Tree" sheet in Excel
router.post('/excel/generate-common-deployment', excelController.generateCommonFromExcel);

// Generate shared/specs.c4 from "Danh mục Data" + "Sheet2" sheets in Excel
router.post('/excel/generate-specs', excelController.generateSpecsFromExcel);

// Generate C4 files for ALL systems found in Excel
router.post('/excel/write-files', excelController.writeAllFilesFromExcel);

// Generate C4 files for a specific system from Excel
router.post('/excel/:systemAlias/write-files', excelController.writeFilesFromExcel);

/**
 * Convert system to C4 files
 */
router.post('/convert/:systemCode', converterController.convertSystem);

/**
 * Element endpoints
 */
// Create new element
router.post('/elements', elementController.create);

/**
 * Element System endpoints
 */
// Get all elements by system alias
router.get('/element-system/:systemAlias', elementController.getBySystemAlias);

// Test DSL content generation for a system
// Query params: type=model|logical|deployment (default: model)
router.post('/element-system/:systemAlias/test-dsl', elementController.testDslContent);

// Write C4 files to system folder (model, logical, deployment)
// Body: { fileTypes?: ['model', 'logical', 'deployment'] }
router.post('/element-system/:systemAlias/write-files', elementController.writeFilesToFolder);

/**
 * LikeC4 Specification endpoints
 */
// Get all specifications
router.get('/likec4-configs/specifications', likeC4SpecificationController.getAll);

// Get specifications grouped by type
router.get('/likec4-configs/specifications/grouped', likeC4SpecificationController.getGrouped);

// Preview specs.c4 content
router.get('/likec4-configs/specifications/preview', likeC4SpecificationController.previewFile);

// Test DSL content generation
router.post('/likec4-configs/specifications/test-dsl', likeC4SpecificationController.testDslContent);

// Get specification by ID
router.get('/likec4-configs/specifications/:id', likeC4SpecificationController.getById);

// Create new specification
router.post('/likec4-configs/specifications', likeC4SpecificationController.create);

// Bulk create specifications
router.post('/likec4-configs/specifications/bulk', likeC4SpecificationController.bulkCreate);

// Generate specs.c4 file
router.post('/likec4-configs/specifications/generate', likeC4SpecificationController.generateFile);

// Update specification
router.put('/likec4-configs/specifications/:id', likeC4SpecificationController.update);

// Delete specification
router.delete('/likec4-configs/specifications/:id', likeC4SpecificationController.delete);

/**
 * Deployment Node endpoints
 */
// Test DSL content for common.deployment.c4 (without writing file)
router.post('/deployment/common/test-dsl', DeploymentNodeController.previewDeploymentContent);

// Generate common.deployment.c4 file
router.post('/deployment/common/generate', DeploymentNodeController.generateCommonDeployment);

// Get all available system codes with deployment nodes
router.get('/deployment/systems', DeploymentNodeController.getAvailableSystems);

// Get all deployment nodes as tree
router.get('/deployment/nodes', DeploymentNodeController.getAllNodes);

// Search deployment nodes by path pattern
router.get('/deployment/nodes/search', DeploymentNodeController.getNodesByPath);

// Get deployment node by alias
router.get('/deployment/nodes/:alias', DeploymentNodeController.getNodeByAlias);

// Create deployment node
router.post('/deployment/nodes', DeploymentNodeController.createNode);

// Update deployment node
router.put('/deployment/nodes/:alias', DeploymentNodeController.updateNode);

// Delete deployment node
router.delete('/deployment/nodes/:alias', DeploymentNodeController.deleteNode);

/**
 * LikeC4 View endpoints
 */
// Get all views (with optional filters: systemAlias, viewType, isActive)
router.get('/views', viewController.getAll);

// Get views grouped by system and type
router.get('/views/grouped', viewController.getGrouped);

// Get views by system alias
router.get('/views/system/:systemAlias', viewController.getBySystemAlias);

// Get view by ID
router.get('/views/:id', viewController.getById);

// Create new logical view (without elements)
router.post('/views/logical', viewController.createLogicalView);

// Create new deployment view (without deployment nodes)
router.post('/views/deployment', viewController.createDeploymentView);

// Add elements to logical view
router.post('/views/:id/elements', viewController.addElementsToView);

// Remove element from logical view
router.delete('/views/:id/elements/:elementAlias', viewController.removeElementFromView);

// Add deployment nodes to deployment view
router.post('/views/:id/deployment-nodes', viewController.addDeploymentNodesToView);

// Remove deployment node from deployment view
router.delete('/views/:id/deployment-nodes/:nodeAlias', viewController.removeDeploymentNodeFromView);

// Create new view (legacy - kept for backward compatibility)
router.post('/views', viewController.create);

// Bulk create views
router.post('/views/bulk', viewController.bulkCreate);

// Update view
router.put('/views/:id', viewController.update);

// Delete view
router.delete('/views/:id', viewController.delete);

/**
 * Relationship endpoints
 */
// Get all relationships (with optional filters: sourceAlias, targetAlias, type, status, sourceSystemAlias)
router.get('/relationships', relationshipController.getAll);

// Get relationships grouped by source
router.get('/relationships/grouped', relationshipController.getGrouped);

// Get relationships by source alias
router.get('/relationships/source/:alias', relationshipController.getBySource);

// Get relationships by target alias
router.get('/relationships/target/:alias', relationshipController.getByTarget);

// Get relationship by ID
router.get('/relationships/:id', relationshipController.getById);

// Create new relationship
router.post('/relationships', relationshipController.create);

// Bulk create relationships
router.post('/relationships/bulk', relationshipController.bulkCreate);

// Update relationship
router.put('/relationships/:id', relationshipController.update);

// Delete relationship
router.delete('/relationships/:id', relationshipController.delete);

export default router;
