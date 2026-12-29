import { registerRootComponent } from 'expo';

import App from './App';

// Prova da Fase 0 do comando por voz; o require some do bundle quando a variável não é definida no build.
const Root = process.env.EXPO_PUBLIC_VOICE_SPIKE === '1' ? require('./src/screens/VoiceSpike').default : App;

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(Root);
