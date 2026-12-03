import {Game} from './game/game';
import {bindDesktopShortcuts} from './ui/desktop-window';
import './ui/desktop-window.css';
import {createGardenStage} from './home/garden-stage';
bindDesktopShortcuts();
const app=createGardenStage();
(window as any).__app=app;
new Game(app);
app.run();
