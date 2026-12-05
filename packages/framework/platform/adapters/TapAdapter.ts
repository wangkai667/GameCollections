import { WebMockAdapter } from './WebMockAdapter';
import { PlatformKind } from '../../interfaces/IPlatformAdapter';

export class TapAdapter extends WebMockAdapter {
    public override readonly kind: PlatformKind = 'tap';

    constructor() {
        super('minigame-iaa');
    }
}
