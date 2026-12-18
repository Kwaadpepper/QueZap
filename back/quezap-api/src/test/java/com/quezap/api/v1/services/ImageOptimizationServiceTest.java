package com.quezap.api.v1.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;
import java.util.zip.Deflater;

import com.quezap.api.v1.exceptions.InvalidFileException;
import com.quezap.api.v1.services.ImageHeaderDimensionsReader.Dimensions;
import com.quezap.api.v1.services.ImageOptimizationService.ImageOptimizationException;
import com.quezap.domain.models.valueobjects.pictures.PictureType;
import com.quezap.domain.models.valueobjects.pictures.PictureUsage;

import org.junit.jupiter.api.Test;

class ImageOptimizationServiceTest {

  @Test
  void shouldConvertSmallPngToWebpWithoutUpscaling() {
    final var service = new ImageOptimizationService(true, "cwebp", 10);
    final var smallPng = createSolidPng(120, 80);

    final var optimized = service.optimize(smallPng, PictureType.PNG, PictureUsage.QUESTION);

    assertThat(optimized.type()).isEqualTo(PictureType.WEBP);
    assertThat(optimized.width()).isEqualTo(120);
    assertThat(optimized.height()).isEqualTo(80);
    final var actualDims = ImageHeaderDimensionsReader.read(optimized.bytes(), PictureType.WEBP);
    assertThat(actualDims).isEqualTo(new Dimensions(120, 80));
  }

  @Test
  void shouldDownscaleLargePngToFitAnswerUsagePreservingAspectRatio() {
    final var service = new ImageOptimizationService(true, "cwebp", 10);
    final var largePng = createSolidPng(1600, 800);

    final var optimized = service.optimize(largePng, PictureType.PNG, PictureUsage.ANSWER);

    assertThat(optimized.type()).isEqualTo(PictureType.WEBP);
    assertThat(optimized.width()).isEqualTo(800);
    assertThat(optimized.height()).isEqualTo(400);
    final var actualDims = ImageHeaderDimensionsReader.read(optimized.bytes(), PictureType.WEBP);
    assertThat(actualDims).isEqualTo(new Dimensions(800, 400));
  }

  @Test
  void shouldDownscaleLargePngToFitBackgroundUsage1920x1080() {
    final var service = new ImageOptimizationService(true, "cwebp", 10);
    final var uhdPng = createSolidPng(2560, 1440);

    final var optimized = service.optimize(uhdPng, PictureType.PNG, PictureUsage.BACKGROUND);

    assertThat(optimized.type()).isEqualTo(PictureType.WEBP);
    assertThat(optimized.width()).isEqualTo(1920);
    assertThat(optimized.height()).isEqualTo(1080);
    final var actualDims = ImageHeaderDimensionsReader.read(optimized.bytes(), PictureType.WEBP);
    assertThat(actualDims).isEqualTo(new Dimensions(1920, 1080));
  }

  @Test
  void shouldComputeTargetDimensionsNeverUpscaling() {
    assertThat(
            ImageOptimizationService.computeTargetDimensions(
                new Dimensions(500, 300), PictureUsage.QUESTION))
        .isEqualTo(new Dimensions(500, 300));
    assertThat(
            ImageOptimizationService.computeTargetDimensions(
                new Dimensions(2000, 2000), PictureUsage.BACKGROUND))
        .isEqualTo(new Dimensions(1080, 1080));
  }

  @Test
  void shouldReturnOriginalImageWhenDisabledButStillRejectDecompressionBombs() {
    final var service = new ImageOptimizationService(false, "nonexistent-cwebp", 10);
    final var png = createSolidPng(100, 50);

    final var result = service.optimize(png, PictureType.PNG, PictureUsage.QUESTION);
    assertThat(result.type()).isEqualTo(PictureType.PNG);
    assertThat(result.bytes()).isEqualTo(png);

    final var bombHeader = createFakePngHeader(13_000, 100);
    assertThatThrownBy(() -> service.optimize(bombHeader, PictureType.PNG, PictureUsage.QUESTION))
        .isInstanceOf(InvalidFileException.class);
  }

  @Test
  void shouldThrowImageOptimizationExceptionWhenBinaryIsMissing() {
    final var service = new ImageOptimizationService(true, "/nonexistent/path/to/cwebp", 5);
    final var png = createSolidPng(64, 64);

    assertThatThrownBy(() -> service.optimize(png, PictureType.PNG, PictureUsage.QUESTION))
        .isInstanceOf(ImageOptimizationException.class);
  }

  private static byte[] createFakePngHeader(int width, int height) {
    final var bytes = new byte[24];
    final byte[] sig = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
    System.arraycopy(sig, 0, bytes, 0, sig.length);
    bytes[11] = 13;
    bytes[12] = 'I';
    bytes[13] = 'H';
    bytes[14] = 'D';
    bytes[15] = 'R';
    writeUint32Be(bytes, 16, width);
    writeUint32Be(bytes, 20, height);
    return bytes;
  }

  /** Pure-Java minimal valid RGB PNG generator (no java.desktop/AWT). */
  private static byte[] createSolidPng(int width, int height) {
    try {
      final var out = new ByteArrayOutputStream();
      out.write(new byte[] {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A});

      final var ihdr = new byte[13];
      writeUint32Be(ihdr, 0, width);
      writeUint32Be(ihdr, 4, height);
      ihdr[8] = 8; // bit depth
      ihdr[9] = 2; // color type RGB
      ihdr[10] = 0; // compression
      ihdr[11] = 0; // filter
      ihdr[12] = 0; // interlace
      writeChunk(out, "IHDR", ihdr);

      final int rowSize = 1 + width * 3;
      final var raw = new byte[rowSize * height];
      for (var y = 0; y < height; y++) {
        final int rowOffset = y * rowSize;
        raw[rowOffset] = 0; // filter None
        for (var x = 0; x < width; x++) {
          final int px = rowOffset + 1 + x * 3;
          raw[px] = 0x33;
          raw[px + 1] = 0x66;
          raw[px + 2] = (byte) 0xCC;
        }
      }
      writeChunk(out, "IDAT", deflate(raw));
      writeChunk(out, "IEND", new byte[0]);
      return out.toByteArray();
    } catch (IOException e) {
      throw new IllegalStateException("Failed to build test PNG", e);
    }
  }

  private static byte[] deflate(byte[] input) {
    final var deflater = new Deflater(Deflater.BEST_SPEED);
    deflater.setInput(input);
    deflater.finish();
    final var out = new ByteArrayOutputStream();
    final var buf = new byte[4096];
    while (!deflater.finished()) {
      final int count = deflater.deflate(buf);
      out.write(buf, 0, count);
    }
    deflater.end();
    return out.toByteArray();
  }

  private static void writeChunk(ByteArrayOutputStream out, String type, byte[] data)
      throws IOException {
    final var len = new byte[4];
    writeUint32Be(len, 0, data.length);
    out.write(len);
    final var typeBytes = type.getBytes(StandardCharsets.US_ASCII);
    out.write(typeBytes);
    out.write(data);
    final var crc = new CRC32();
    crc.update(typeBytes);
    crc.update(data);
    final var crcBytes = new byte[4];
    writeUint32Be(crcBytes, 0, (int) crc.getValue());
    out.write(crcBytes);
  }

  private static void writeUint32Be(byte[] target, int offset, int value) {
    target[offset] = (byte) ((value >>> 24) & 0xFF);
    target[offset + 1] = (byte) ((value >>> 16) & 0xFF);
    target[offset + 2] = (byte) ((value >>> 8) & 0xFF);
    target[offset + 3] = (byte) (value & 0xFF);
  }
}
