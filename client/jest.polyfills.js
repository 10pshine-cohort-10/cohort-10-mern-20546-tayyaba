// jsdom lacks a few Web APIs that React Router 7 data routers expect.
const { TextEncoder, TextDecoder } = require('node:util');

Object.assign(global, { TextEncoder, TextDecoder });
require('whatwg-fetch'); // provides Request / Response / Headers
