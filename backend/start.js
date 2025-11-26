#!/usr/bin/env node

// Load environment variables from .env file
require('dotenv').config();

// Start the server
require('./dist/src/server.js');
