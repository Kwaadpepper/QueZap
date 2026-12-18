package com.quezap.api.v1.services;

import com.quezap.api.v1.exceptions.InvalidFileException;
import com.quezap.domain.models.valueobjects.pictures.PictureType;

import org.jspecify.annotations.NullMarked;

/**
 * Pure Java image header parser (PNG IHDR, JPEG SOF0/SOF2, WebP VP8/VP8L/VP8X).
 *
 * <p>Avoids {@code java.desktop} / AWT for GraalVM Native Image compatibility and rejects
 * decompression bombs exceeding {@link #MAX_DIMENSION} or {@link #MAX_PIXELS}.
 */
@NullMarked
public final class ImageHeaderDimensionsReader {

  public static final int MAX_DIMENSION = 12_000;
  public static final long MAX_PIXELS = 40_000_000L;

  private static final byte[] PNG_SIGNATURE = {
    (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
  };

  private ImageHeaderDimensionsReader() {
    // Utility class
  }

  public record Dimensions(int width, int height) {}

  public static Dimensions read(byte[] data, PictureType type) {
    if (data.length == 0) {
      throw new InvalidFileException("Image data is empty.");
    }
    final var dimensions =
        switch (type) {
          case PNG -> readPng(data);
          case JPG -> readJpeg(data);
          case WEBP -> readWebp(data);
        };
    return validate(dimensions.width(), dimensions.height());
  }

  private static Dimensions readPng(byte[] data) {
    if (data.length < 24) {
      throw new InvalidFileException("PNG image header is truncated.");
    }
    for (var i = 0; i < PNG_SIGNATURE.length; i++) {
      if (data[i] != PNG_SIGNATURE[i]) {
        throw new InvalidFileException("Invalid PNG signature.");
      }
    }
    final long ihdrLength = readUint32Be(data, 8);
    if (ihdrLength < 13) {
      throw new InvalidFileException("Invalid PNG IHDR chunk length.");
    }
    if (data[12] != 'I' || data[13] != 'H' || data[14] != 'D' || data[15] != 'R') {
      throw new InvalidFileException("PNG missing IHDR chunk.");
    }
    final long width = readUint32Be(data, 16);
    final long height = readUint32Be(data, 20);
    return validate(width, height);
  }

  private static Dimensions readJpeg(byte[] data) {
    if (data.length < 4 || (data[0] & 0xFF) != 0xFF || (data[1] & 0xFF) != 0xD8) {
      throw new InvalidFileException("Invalid JPEG signature.");
    }

    var pos = 2;
    while (pos < data.length) {
      if ((data[pos] & 0xFF) != 0xFF) {
        throw new InvalidFileException("Malformed JPEG marker structure.");
      }
      while (pos < data.length && (data[pos] & 0xFF) == 0xFF) {
        pos++;
      }
      if (pos >= data.length) {
        break;
      }

      final int marker = data[pos] & 0xFF;
      pos++;

      if (marker == 0x00 || marker == 0x01 || (marker >= 0xD0 && marker <= 0xD8)) {
        continue;
      }
      if (marker == 0xD9 || marker == 0xDA) {
        break;
      }

      if (pos + 2 > data.length) {
        throw new InvalidFileException("Truncated JPEG segment length.");
      }
      final int segmentLength = readUint16Be(data, pos);
      if (segmentLength < 2 || pos + segmentLength > data.length) {
        throw new InvalidFileException("Invalid JPEG segment length.");
      }

      if (isSofMarker(marker)) {
        if (segmentLength < 7) {
          throw new InvalidFileException("Truncated JPEG SOF segment.");
        }
        final int height = readUint16Be(data, pos + 3);
        final int width = readUint16Be(data, pos + 5);
        return validate(width, height);
      }

      pos += segmentLength;
    }

    throw new InvalidFileException("JPEG image is missing a Start Of Frame (SOF) header.");
  }

  private static boolean isSofMarker(int marker) {
    return marker == 0xC0
        || marker == 0xC1
        || marker == 0xC2
        || marker == 0xC3
        || (marker >= 0xC5 && marker <= 0xC7)
        || (marker >= 0xC9 && marker <= 0xCB)
        || (marker >= 0xCD && marker <= 0xCF);
  }

  private static Dimensions readWebp(byte[] data) {
    if (data.length < 20) {
      throw new InvalidFileException("WebP image header is truncated.");
    }
    if (!matchesFourCc(data, 0, 'R', 'I', 'F', 'F')
        || !matchesFourCc(data, 8, 'W', 'E', 'B', 'P')) {
      throw new InvalidFileException("Invalid WebP RIFF/WEBP signature.");
    }

    if (matchesFourCc(data, 12, 'V', 'P', '8', ' ')) {
      return readWebpVp8(data);
    }
    if (matchesFourCc(data, 12, 'V', 'P', '8', 'L')) {
      return readWebpVp8L(data);
    }
    if (matchesFourCc(data, 12, 'V', 'P', '8', 'X')) {
      return readWebpVp8X(data);
    }
    throw new InvalidFileException("Unsupported or malformed WebP chunk header.");
  }

  private static Dimensions readWebpVp8(byte[] data) {
    if (data.length < 30) {
      throw new InvalidFileException("WebP VP8 header is truncated.");
    }
    if ((data[20] & 0x01) != 0) {
      throw new InvalidFileException("WebP VP8 frame is not a key frame.");
    }
    if ((data[23] & 0xFF) != 0x9D || (data[24] & 0xFF) != 0x01 || (data[25] & 0xFF) != 0x2A) {
      throw new InvalidFileException("Invalid WebP VP8 start code.");
    }
    final int width = readUint16Le(data, 26) & 0x3FFF;
    final int height = readUint16Le(data, 28) & 0x3FFF;
    return validate(width, height);
  }

  private static Dimensions readWebpVp8L(byte[] data) {
    if (data.length < 25) {
      throw new InvalidFileException("WebP VP8L header is truncated.");
    }
    if ((data[20] & 0xFF) != 0x2F) {
      throw new InvalidFileException("Invalid WebP VP8L signature byte.");
    }
    final int b0 = data[21] & 0xFF;
    final int b1 = data[22] & 0xFF;
    final int b2 = data[23] & 0xFF;
    final int b3 = data[24] & 0xFF;
    final int bits = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);
    final int width = (bits & 0x3FFF) + 1;
    final int height = ((bits >>> 14) & 0x3FFF) + 1;
    return validate(width, height);
  }

  private static Dimensions readWebpVp8X(byte[] data) {
    if (data.length < 30) {
      throw new InvalidFileException("WebP VP8X header is truncated.");
    }
    final long width = readUint24Le(data, 24) + 1L;
    final long height = readUint24Le(data, 27) + 1L;
    return validate(width, height);
  }

  private static Dimensions validate(long width, long height) {
    if (width <= 0 || height <= 0) {
      throw new InvalidFileException("Image dimensions must be strictly positive.");
    }
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      throw new InvalidFileException(
          "Image dimensions exceed maximum allowed size ("
              + MAX_DIMENSION
              + "x"
              + MAX_DIMENSION
              + ").");
    }
    if (width * height > MAX_PIXELS) {
      throw new InvalidFileException(
          "Image pixel count exceeds maximum allowed (" + MAX_PIXELS + " pixels).");
    }
    return new Dimensions((int) width, (int) height);
  }

  private static boolean matchesFourCc(byte[] data, int offset, char a, char b, char c, char d) {
    return data[offset] == (byte) a
        && data[offset + 1] == (byte) b
        && data[offset + 2] == (byte) c
        && data[offset + 3] == (byte) d;
  }

  private static int readUint16Be(byte[] data, int offset) {
    return ((data[offset] & 0xFF) << 8) | (data[offset + 1] & 0xFF);
  }

  private static int readUint16Le(byte[] data, int offset) {
    return (data[offset] & 0xFF) | ((data[offset + 1] & 0xFF) << 8);
  }

  private static long readUint24Le(byte[] data, int offset) {
    return (data[offset] & 0xFFL)
        | ((data[offset + 1] & 0xFFL) << 8)
        | ((data[offset + 2] & 0xFFL) << 16);
  }

  private static long readUint32Be(byte[] data, int offset) {
    return ((data[offset] & 0xFFL) << 24)
        | ((data[offset + 1] & 0xFFL) << 16)
        | ((data[offset + 2] & 0xFFL) << 8)
        | (data[offset + 3] & 0xFFL);
  }
}
