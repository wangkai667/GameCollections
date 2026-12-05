export class ScreenShake {
    private _trauma = 0;
    public offsetX = 0;
    public offsetY = 0;

    public addTrauma(amount: number): void {
        this._trauma = Math.min(1, this._trauma + Math.max(0, amount));
    }

    public update(dt: number, maxOffset = 10): void {
        if (this._trauma <= 0.001) {
            this._trauma = 0;
            this.offsetX = 0;
            this.offsetY = 0;
            return;
        }
        const shake = this._trauma * this._trauma * maxOffset;
        this.offsetX = (Math.random() * 2 - 1) * shake;
        this.offsetY = (Math.random() * 2 - 1) * shake;
        this._trauma = Math.max(0, this._trauma - dt * 3.4);
    }

    public reset(): void {
        this._trauma = 0;
        this.offsetX = 0;
        this.offsetY = 0;
    }
}
