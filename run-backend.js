const moduleAlias = require('module-alias');
moduleAlias.addAliases({
  '@': '/var/www/avertum/backend/dist',
  '@prisma/client': '/var/www/avertum/backend/dist/generated'
});
require('/var/www/avertum/backend/dist/server.js');
