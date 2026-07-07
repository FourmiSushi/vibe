export class MicInput {
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private readonly waveform = new Float32Array(1024);
  private readonly spectrum = new Uint8Array(1024);
  private active = false;
  private selectedDeviceId: string | null = null;

  get isActive(): boolean {
    return this.active;
  }

  async start(deviceId?: string | null): Promise<void> {
    if (this.active) return;
    if (deviceId !== undefined) {
      this.selectedDeviceId = deviceId;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        ...(this.selectedDeviceId ? { deviceId: { exact: this.selectedDeviceId } } : {}),
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    });
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.2;
    source.connect(analyser);

    this.stream = stream;
    this.context = context;
    this.source = source;
    this.analyser = analyser;
    this.active = true;

    const track = stream.getAudioTracks()[0];
    if (track) {
      const settings = track.getSettings();
      if (settings.deviceId) this.selectedDeviceId = settings.deviceId;
    }
  }

  async stop(): Promise<void> {
    this.active = false;
    this.analyser = null;
    this.source?.disconnect();
    this.source = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
  }

  sample(): Float32Array | null {
    if (!this.active || !this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this.waveform);
    return this.waveform;
  }

  sampleSpectrum(): Uint8Array | null {
    if (!this.active || !this.analyser) return null;
    this.analyser.getByteFrequencyData(this.spectrum);
    return this.spectrum;
  }

  async listInputDevices(): Promise<MediaDeviceInfo[]> {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === "audioinput");
  }

  get currentDeviceId(): string | null {
    return this.selectedDeviceId;
  }
}

