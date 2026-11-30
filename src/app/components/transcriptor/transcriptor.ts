import { Component, OnDestroy, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { TranscriptorService } from '../../services/transcriptorService/transcriptor-service';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { ToastService } from '../../services/toast/toast.service';

@Component({
  selector: 'app-transcriptor',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './transcriptor.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './transcriptor.css',
})
export class Transcriptor implements OnDestroy {
  transcription: string = '';
  isLoading: boolean = false;
  selectedFile: File | null = null;
  audioUrl: SafeUrl | null = null;
  isDragging: boolean = false;
  isPlaying: boolean = false;
  
  visualizerBars = new Array(20).fill(3); 

  constructor(
    private transcriptorService: TranscriptorService,
    private sanitizer: DomSanitizer,
    private toast: ToastService
  ) {}

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.procesarArchivo(event.dataTransfer.files[0]);
    }
  }

  onFileSelected(event: any) {
    if (event.target.files && event.target.files.length > 0) {
      this.procesarArchivo(event.target.files[0]);
    }
  }

  procesarArchivo(file: File) {
    if (!file.type.startsWith('audio/')) {
      this.toast.warning('Por favor sube solo archivos de audio.');
      return;
    }
    
    this.selectedFile = file;
    const objectUrl = URL.createObjectURL(file);
    this.audioUrl = this.sanitizer.bypassSecurityTrustUrl(objectUrl);
    this.transcription = "";
    this.isPlaying = false; 
  }

  // Métodos para controlar la reproducción
  onAudioPlay() {
    this.isPlaying = true;
  }

  onAudioPause() {
    this.isPlaying = false;
  }

  onAudioEnded() {
    this.isPlaying = false;
  }


  uploadAndTranscribe() {
    if (!this.selectedFile) return;
    this.isLoading = true;
    this.transcription = ''; 

    this.transcriptorService.transcribeFile(this.selectedFile).subscribe({
      next: (res: any) => {
        console.log('Respuesta n8n:', res);

        if (!res) {
           this.transcription = "Error: La respuesta del servidor fue vacía. Probablemente el archivo excede el límite de 25MB de Groq.";
           this.isLoading = false;
           return;
        }

        // Si es un array, toma el primer elemento
        const data = Array.isArray(res) && res.length > 0 ? res[0] : res;
        const textoRecibido = data.text || data.transcription || data.output;

        if (textoRecibido) {
          this.transcription = textoRecibido;
        } else {
          console.warn('Recibido objeto vacío:', res);
          this.transcription = "No se pudo extraer texto del audio. Intenta de nuevo.";
        }

        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error:', err);
        this.transcription = "Ocurrió un error. Revisa la conexión.";
        this.isLoading = false;
      }
    });
  }

  copyToClipboard() {
    if (this.transcription) {
      navigator.clipboard.writeText(this.transcription);
    }
  }

  reset() {
    this.selectedFile = null;
    this.audioUrl = null;
    this.transcription = '';
    this.isPlaying = false;
  }

  ngOnDestroy() {
    if (this.audioUrl) {
    }
  }
}
