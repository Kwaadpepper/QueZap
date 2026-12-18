package com.quezap.api.v1.services;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.quezap.api.v1.exceptions.InvalidFileException;
import com.quezap.api.v1.services.ImageHeaderDimensionsReader.Dimensions;
import com.quezap.domain.models.valueobjects.pictures.PictureType;
import com.quezap.domain.models.valueobjects.pictures.PictureUsage;

import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@NullMarked
@Service
public class ImageOptimizationService {

  private static final Logger logger = LoggerFactory.getLogger(ImageOptimizationService.class);
  private static final int DEFAULT_TIMEOUT_SECONDS = 10;
  private static final int MAX_STDERR_LOG_LENGTH = 512;

  private final boolean enabled;
  private final String cwebpPath;
  private final int timeoutSeconds;

  @Autowired
  public ImageOptimizationService(
      @Value("${app.pictures.optimization.enabled:true}") boolean enabled,
      @Value("${app.pictures.optimization.cwebp-path:cwebp}") String cwebpPath,
      @Value("${app.pictures.optimization.timeout-seconds:10}") int timeoutSeconds) {
    this.enabled = enabled;
    this.cwebpPath = cwebpPath.isBlank() ? "cwebp" : cwebpPath.trim();
    this.timeoutSeconds = timeoutSeconds > 0 ? timeoutSeconds : DEFAULT_TIMEOUT_SECONDS;
  }

  public static final class OptimizedImage {
    private final byte[] bytes;
    private final PictureType type;
    private final int width;
    private final int height;

    public OptimizedImage(byte[] bytes, PictureType type, int width, int height) {
      this.bytes = bytes.clone();
      this.type = type;
      this.width = width;
      this.height = height;
    }

    public byte[] bytes() {
      return bytes.clone();
    }

    public PictureType type() {
      return type;
    }

    public int width() {
      return width;
    }

    public int height() {
      return height;
    }
  }

  public OptimizedImage optimize(byte[] inputBytes, PictureType inputType, PictureUsage usage) {
    if (inputBytes.length == 0) {
      throw new InvalidFileException("Image file must not be empty.");
    }

    final var sourceDimensions = ImageHeaderDimensionsReader.read(inputBytes, inputType);
    if (!enabled) {
      return new OptimizedImage(
          inputBytes, inputType, sourceDimensions.width(), sourceDimensions.height());
    }

    final var targetDimensions = computeTargetDimensions(sourceDimensions, usage);
    final var needsResize = !targetDimensions.equals(sourceDimensions);

    Path tempDir = null;
    try {
      tempDir = Files.createTempDirectory("quezap-img-opt-");
      final var inputExtension = inputType.extensions().get(0);
      final var inputFile = tempDir.resolve("input." + inputExtension);
      final var outputFile = tempDir.resolve("output.webp");
      final var errFile = tempDir.resolve("cwebp.err");

      Files.write(inputFile, inputBytes);

      final var command = buildCommand(usage, targetDimensions, needsResize, inputFile, outputFile);
      final var processBuilder = new ProcessBuilder(command);
      processBuilder.redirectOutput(ProcessBuilder.Redirect.DISCARD);
      processBuilder.redirectError(errFile.toFile());

      final var process = processBuilder.start();
      final boolean finished;
      try {
        finished = process.waitFor(timeoutSeconds, TimeUnit.SECONDS);
      } catch (InterruptedException e) {
        process.destroyForcibly();
        Thread.currentThread().interrupt();
        throw new ImageOptimizationException("Image optimization interrupted", e);
      }

      if (!finished) {
        process.destroyForcibly();
        try {
          process.waitFor(2, TimeUnit.SECONDS);
        } catch (InterruptedException _) {
          Thread.currentThread().interrupt();
        }
        throw new ImageOptimizationException(
            "Image optimization timed out after " + timeoutSeconds + "s");
      }

      final var exitCode = process.exitValue();
      if (exitCode != 0) {
        final var stderr = readErrorSnippet(errFile);
        logger.warn("cwebp exited with code {} for usage {}: {}", exitCode, usage, stderr);
        throw new ImageOptimizationException("cwebp failed with exit code " + exitCode);
      }

      if (!Files.exists(outputFile)) {
        throw new ImageOptimizationException("cwebp did not produce an output file");
      }
      final var outputBytes = Files.readAllBytes(outputFile);
      if (outputBytes.length == 0) {
        throw new ImageOptimizationException("cwebp produced an empty output file");
      }

      return new OptimizedImage(
          outputBytes, PictureType.WEBP, targetDimensions.width(), targetDimensions.height());
    } catch (IOException e) {
      throw new ImageOptimizationException("Failed to execute cwebp image optimization", e);
    } finally {
      cleanupTempDirectory(tempDir);
    }
  }

  static Dimensions computeTargetDimensions(Dimensions source, PictureUsage usage) {
    final int srcW = source.width();
    final int srcH = source.height();
    final int maxW = usage.maxWidth();
    final int maxH = usage.maxHeight();

    if (srcW <= maxW && srcH <= maxH) {
      return source;
    }

    final double scale = Math.min((double) maxW / srcW, (double) maxH / srcH);
    final int targetW = Math.clamp(Math.round(srcW * scale), 1, maxW);
    final int targetH = Math.clamp(Math.round(srcH * scale), 1, maxH);
    return new Dimensions(targetW, targetH);
  }

  private List<String> buildCommand(
      PictureUsage usage, Dimensions target, boolean needsResize, Path inputFile, Path outputFile) {
    final var command = new ArrayList<String>(14);
    command.add(cwebpPath);
    command.add("-quiet");
    command.add("-q");
    command.add(String.valueOf(usage.quality()));
    command.add("-m");
    command.add("4");
    command.add("-af");
    if (needsResize) {
      command.add("-resize");
      command.add(String.valueOf(target.width()));
      command.add(String.valueOf(target.height()));
    }
    command.add(inputFile.toString());
    command.add("-o");
    command.add(outputFile.toString());
    return command;
  }

  private static String readErrorSnippet(Path errFile) {
    try {
      if (!Files.exists(errFile)) {
        return "";
      }
      final var content = Files.readString(errFile, StandardCharsets.UTF_8).trim();
      if (content.length() > MAX_STDERR_LOG_LENGTH) {
        return content.substring(0, MAX_STDERR_LOG_LENGTH) + "...";
      }
      return content;
    } catch (IOException _) {
      return "";
    }
  }

  private static void cleanupTempDirectory(@Nullable Path tempDir) {
    if (tempDir == null) {
      return;
    }
    try (var stream = Files.list(tempDir)) {
      for (final var path : stream.toList()) {
        try {
          Files.deleteIfExists(path);
        } catch (IOException e) {
          logger.debug("Failed to delete temp file {}", path, e);
        }
      }
      Files.deleteIfExists(tempDir);
    } catch (IOException e) {
      logger.debug("Failed to clean up temp directory {}", tempDir, e);
    }
  }

  public static class ImageOptimizationException extends RuntimeException {
    public ImageOptimizationException(String message) {
      super(message);
    }

    public ImageOptimizationException(String message, Throwable cause) {
      super(message, cause);
    }
  }
}
