const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// Os modelos de voz passam do limite de 25 MB do backup do Android. Sem excluí-los, o backup
// inteiro falha, inclusive o dos perfis do usuário. Podem ser baixados de novo a qualquer momento.
const EXCLUDE = '<exclude domain="file" path="voz/" />';
const FILES = {
  'voice_backup_rules.xml': `<full-backup-content>${EXCLUDE}</full-backup-content>`, // Android 11 e anteriores
  'voice_data_extraction_rules.xml': `<data-extraction-rules><cloud-backup>${EXCLUDE}</cloud-backup></data-extraction-rules>`,
};

module.exports = (config) => {
  config = withAndroidManifest(config, (config) => {
    const app = config.modResults.manifest.application[0].$;
    app['android:fullBackupContent'] = '@xml/voice_backup_rules';
    app['android:dataExtractionRules'] = '@xml/voice_data_extraction_rules';
    return config;
  });
  return withDangerousMod(config, ['android', (config) => {
    const dir = path.join(config.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, xml] of Object.entries(FILES)) {
      fs.writeFileSync(path.join(dir, name), `<?xml version="1.0" encoding="utf-8"?>\n${xml}\n`);
    }
    return config;
  }]);
};
