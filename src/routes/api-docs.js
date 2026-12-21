import path from 'node:path';
import express, { Router } from 'express';
import swaggerUiPath from 'swagger-ui-dist/absolute-path.js';
import { config } from '../config.js';

export const apiDocsRouter = Router();

// Replaces the default script of the package, which opens a demo API
const initializer = `window.ui = SwaggerUIBundle({
  url: '/api-docs/openapi.yaml',
  dom_id: '#swagger-ui',
  presets: [SwaggerUIBundle.presets.apis],
  validatorUrl: null,
});`;

apiDocsRouter.get('/swagger-initializer.js', (req, res) => {
  res.type('js').send(initializer);
});
apiDocsRouter.get('/openapi.yaml', (req, res) => {
  res.sendFile(path.join(config.root, 'docs', 'openapi.yaml'));
});
apiDocsRouter.use(express.static(swaggerUiPath()));
