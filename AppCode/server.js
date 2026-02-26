const express = require('express');
const cors = require('cors');
const AWS = require('aws-sdk');
const client = require('prom-client');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const METRICS_PORT = process.env.METRICS_PORT || 9090;

// ============ Prometheus Metrics Setup ============
const register = new client.Registry();

// Default metrics
client.collectDefaultMetrics({ register });

// Custom metrics
const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const dynamodbOperationsTotal = new client.Counter({
  name: 'dynamodb_operations_total',
  help: 'Total number of DynamoDB operations',
  labelNames: ['operation', 'status'],
  registers: [register],
});

const dynamodbOperationDuration = new client.Histogram({
  name: 'dynamodb_operation_duration_seconds',
  help: 'Duration of DynamoDB operations in seconds',
  labelNames: ['operation'],
  registers: [register],
});

const activeConnections = new client.Gauge({
  name: 'active_connections',
  help: 'Number of active connections',
  registers: [register],
});

// ============ Middleware ============
app.use(cors());
app.use(express.json());

// Request logging and metrics middleware
app.use((req, res, next) => {
  activeConnections.inc();
  const startTime = Date.now();

  res.on('finish', () => {
    const duration = (Date.now() - startTime) / 1000;
    httpRequestDuration.observe(
      { method: req.method, route: req.route?.path || req.path, status_code: res.statusCode },
      duration
    );
    httpRequestsTotal.inc({
      method: req.method,
      route: req.route?.path || req.path,
      status_code: res.statusCode,
    });
    activeConnections.dec();
  });

  next();
});

// ============ AWS DynamoDB Setup ============
const dynamodb = new AWS.DynamoDB.DocumentClient({
  region: process.env.AWS_REGION || 'us-east-1',
});

const TABLE_NAME = process.env.DYNAMODB_TABLE || 'todos-table-prod';

// ============ Health Check Endpoints ============
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/ready', (req, res) => {
  // Check DynamoDB connectivity
  dynamodb.describe({ TableName: TABLE_NAME }, (err, data) => {
    if (err) {
      res.status(503).json({ status: 'not ready', error: err.message });
    } else {
      res.status(200).json({ status: 'ready', timestamp: new Date().toISOString() });
    }
  });
});

// ============ API Routes ============

// GET all todos
app.get('/api/todos', async (req, res) => {
  const operation = 'scan';
  const startTime = Date.now();

  try {
    const result = await dynamodb.scan({ TableName: TABLE_NAME }).promise();

    const duration = (Date.now() - startTime) / 1000;
    dynamodbOperationDuration.observe({ operation }, duration);
    dynamodbOperationsTotal.inc({ operation, status: 'success' });

    res.status(200).json(result.Items || []);
  } catch (error) {
    dynamodbOperationsTotal.inc({ operation, status: 'error' });
    console.error('Error scanning todos:', error);
    res.status(500).json({ error: 'Failed to fetch todos', message: error.message });
  }
});

// GET a specific todo
app.get('/api/todos/:id', async (req, res) => {
  const operation = 'get';
  const startTime = Date.now();

  try {
    const result = await dynamodb
      .get({
        TableName: TABLE_NAME,
        Key: { id: req.params.id },
      })
      .promise();

    const duration = (Date.now() - startTime) / 1000;
    dynamodbOperationDuration.observe({ operation }, duration);
    dynamodbOperationsTotal.inc({ operation, status: 'success' });

    if (result.Item) {
      res.status(200).json(result.Item);
    } else {
      res.status(404).json({ error: 'Todo not found' });
    }
  } catch (error) {
    dynamodbOperationsTotal.inc({ operation, status: 'error' });
    console.error('Error getting todo:', error);
    res.status(500).json({ error: 'Failed to get todo', message: error.message });
  }
});

// POST - Create a new todo
app.post('/api/todos', async (req, res) => {
  const operation = 'put';
  const startTime = Date.now();

  try {
    const { title } = req.body;

    if (!title || title.trim() === '') {
      return res.status(400).json({ error: 'Title is required' });
    }

    const newTodo = {
      id: Date.now().toString(),
      title: title.trim(),
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await dynamodb.put({ TableName: TABLE_NAME, Item: newTodo }).promise();

    const duration = (Date.now() - startTime) / 1000;
    dynamodbOperationDuration.observe({ operation }, duration);
    dynamodbOperationsTotal.inc({ operation, status: 'success' });

    res.status(201).json(newTodo);
  } catch (error) {
    dynamodbOperationsTotal.inc({ operation, status: 'error' });
    console.error('Error creating todo:', error);
    res.status(500).json({ error: 'Failed to create todo', message: error.message });
  }
});

// PUT - Update a todo
app.put('/api/todos/:id', async (req, res) => {
  const operation = 'update';
  const startTime = Date.now();

  try {
    const { title, completed } = req.body;
    const updateExpression = [];
    const expressionAttributeValues = {};

    if (title !== undefined) {
      updateExpression.push('title = :title');
      expressionAttributeValues[':title'] = title;
    }

    if (completed !== undefined) {
      updateExpression.push('completed = :completed');
      expressionAttributeValues[':completed'] = completed;
    }

    if (updateExpression.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateExpression.push('updatedAt = :updatedAt');
    expressionAttributeValues[':updatedAt'] = new Date().toISOString();

    const result = await dynamodb
      .update({
        TableName: TABLE_NAME,
        Key: { id: req.params.id },
        UpdateExpression: updateExpression.join(', '),
        ExpressionAttributeValues: expressionAttributeValues,
        ReturnValues: 'ALL_NEW',
      })
      .promise();

    const duration = (Date.now() - startTime) / 1000;
    dynamodbOperationDuration.observe({ operation }, duration);
    dynamodbOperationsTotal.inc({ operation, status: 'success' });

    res.status(200).json(result.Attributes);
  } catch (error) {
    dynamodbOperationsTotal.inc({ operation, status: 'error' });
    console.error('Error updating todo:', error);
    res.status(500).json({ error: 'Failed to update todo', message: error.message });
  }
});

// DELETE - Remove a todo
app.delete('/api/todos/:id', async (req, res) => {
  const operation = 'delete';
  const startTime = Date.now();

  try {
    await dynamodb
      .delete({
        TableName: TABLE_NAME,
        Key: { id: req.params.id },
      })
      .promise();

    const duration = (Date.now() - startTime) / 1000;
    dynamodbOperationDuration.observe({ operation }, duration);
    dynamodbOperationsTotal.inc({ operation, status: 'success' });

    res.status(200).json({ message: 'Todo deleted successfully' });
  } catch (error) {
    dynamodbOperationsTotal.inc({ operation, status: 'error' });
    console.error('Error deleting todo:', error);
    res.status(500).json({ error: 'Failed to delete todo', message: error.message });
  }
});

// ============ Metrics Endpoint ============
app.get('/metrics', (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(register.metrics());
});

// ============ Error Handling ============
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found', path: req.path });
});

// ============ Server Startup ============
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 ToDo API Server running on port ${PORT}`);
  console.log(`📊 Metrics available at http://localhost:${PORT}/metrics`);
  console.log(`❤️ Health check at http://localhost:${PORT}/health`);
  console.log(`🔍 Readiness check at http://localhost:${PORT}/ready`);
  console.log(`📚 DynamoDB Table: ${TABLE_NAME}`);
  console.log(`🌍 AWS Region: ${process.env.AWS_REGION || 'us-east-1'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = app;
