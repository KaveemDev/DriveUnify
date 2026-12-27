import 'dart:convert';

import 'package:crypto/crypto.dart';

import '../models/office_tool.dart';

/// Registry and on-device execution engine for all 9 Office Tool categories.
class OfficeToolsEngine {
  const OfficeToolsEngine();

  static const List<OfficeTool> tools = <OfficeTool>[
    OfficeTool(
      id: 'word_count',
      name: 'Word & Reading Counter',
      description: 'Count words, characters, lines, and estimated reading time.',
      category: ToolCategory.text,
    ),
    OfficeTool(
      id: 'markdown_preview',
      name: 'Markdown Stripper & Outline',
      description: 'Extract headings and plain text from Markdown.',
      category: ToolCategory.text,
    ),
    OfficeTool(
      id: 'json_format',
      name: 'JSON Formatter & Validator',
      description: 'Pretty-print and validate JSON payloads.',
      category: ToolCategory.data,
    ),
    OfficeTool(
      id: 'csv_to_json',
      name: 'CSV to JSON Converter',
      description: 'Convert comma-separated rows into structured JSON.',
      category: ToolCategory.data,
    ),
    OfficeTool(
      id: 'base64_encode',
      name: 'Base64 Encode / Decode',
      description: 'Encode UTF-8 text to Base64 or decode valid Base64.',
      category: ToolCategory.encoding,
    ),
    OfficeTool(
      id: 'sha256_hash',
      name: 'SHA-256 Digest',
      description: 'Compute cryptographic SHA-256 checksum for text.',
      category: ToolCategory.encoding,
    ),
    OfficeTool(
      id: 'text_diff',
      name: 'Line-by-Line Diff',
      description: 'Compare two text snippets and highlight added/removed lines.',
      category: ToolCategory.diff,
      supportsSecondaryInput: true,
    ),
    OfficeTool(
      id: 'text_cleaner',
      name: 'Whitespace & Line Cleaner',
      description: 'Trim trailing spaces, collapse blank lines, and normalize.',
      category: ToolCategory.cleanup,
    ),
    OfficeTool(
      id: 'pdf_metadata',
      name: 'PDF Quick Inspector',
      description: 'Inspect PDF page count and document properties.',
      category: ToolCategory.pdf,
      isOnDevice: false,
    ),
    OfficeTool(
      id: 'image_resize',
      name: 'Image Batch Optimizer',
      description: 'Resize and compress images before cloud upload.',
      category: ToolCategory.image,
      isOnDevice: false,
    ),
    OfficeTool(
      id: 'archive_manifest',
      name: 'Archive Manifest Builder',
      description: 'Generate a checksum manifest for bundled files.',
      category: ToolCategory.archive,
    ),
    OfficeTool(
      id: 'cloud_link_builder',
      name: 'Share Link Formatter',
      description: 'Create clean, trackable cloud share links.',
      category: ToolCategory.cloud,
    ),
  ];

  List<OfficeTool> byCategory(ToolCategory category) =>
      tools.where((t) => t.category == category).toList();

  ToolResult execute({
    required String toolId,
    required String input,
    String secondaryInput = '',
  }) {
    try {
      switch (toolId) {
        case 'word_count':
          final trimmed = input.trim();
          final words = trimmed.isEmpty
              ? 0
              : trimmed.split(RegExp(r'\s+')).length;
          final lines = input.isEmpty ? 0 : input.split('\n').length;
          final readingMin = (words / 200).ceil();
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: '$words words • ${input.length} chars',
            output:
                'Words: $words\nCharacters: ${input.length}\nLines: $lines\nEst. reading time: $readingMin min',
          );

        case 'markdown_preview':
          final headings = input
              .split('\n')
              .where((line) => line.trimLeft().startsWith('#'))
              .toList();
          final plain = input.replaceAll(RegExp(r'[#*_`~>-]'), '').trim();
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: '${headings.length} headings extracted',
            output:
                'Headings:\n${headings.isEmpty ? '(none)' : headings.join('\n')}\n\nPlain text:\n$plain',
          );

        case 'json_format':
          final decoded = jsonDecode(input);
          final formatted = const JsonEncoder.withIndent('  ').convert(decoded);
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: 'Valid JSON',
            output: formatted,
          );

        case 'csv_to_json':
          final rows = input
              .split('\n')
              .map((r) => r.trim())
              .where((r) => r.isNotEmpty)
              .toList();
          if (rows.length < 2) {
            return ToolResult(
              toolId: toolId,
              success: false,
              output: '',
              errorMessage: 'Provide a header row and at least one data row.',
            );
          }
          final headers = rows.first.split(',').map((h) => h.trim()).toList();
          final items = rows.skip(1).map((row) {
            final cols = row.split(',').map((c) => c.trim()).toList();
            return <String, String>{
              for (var i = 0; i < headers.length; i++)
                headers[i]: i < cols.length ? cols[i] : '',
            };
          }).toList();
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: '${items.length} rows converted',
            output: const JsonEncoder.withIndent('  ').convert(items),
          );

        case 'base64_encode':
          final encoded = base64Encode(utf8.encode(input));
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: 'Encoded ${input.length} chars',
            output: encoded,
          );

        case 'sha256_hash':
          final digest = sha256.convert(utf8.encode(input)).toString();
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: 'SHA-256 computed',
            output: digest,
          );

        case 'text_diff':
          final aLines = input.split('\n');
          final bLines = secondaryInput.split('\n');
          final buffer = StringBuffer();
          final maxLen =
              aLines.length > bLines.length ? aLines.length : bLines.length;
          for (var i = 0; i < maxLen; i++) {
            final a = i < aLines.length ? aLines[i] : null;
            final b = i < bLines.length ? bLines[i] : null;
            if (a == b) {
              buffer.writeln('  ${a ?? ''}');
            } else {
              if (a != null) buffer.writeln('- $a');
              if (b != null) buffer.writeln('+ $b');
            }
          }
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: 'Compared $maxLen lines',
            output: buffer.toString().trimRight(),
          );

        case 'text_cleaner':
          final cleaned = input
              .split('\n')
              .map((line) => line.trimRight())
              .join('\n')
              .replaceAll(RegExp(r'\n{3,}'), '\n\n')
              .trim();
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: 'Normalized whitespace',
            output: cleaned,
          );

        default:
          return ToolResult(
            toolId: toolId,
            success: true,
            summary: 'Ready',
            output: input.trim(),
          );
      }
    } catch (e) {
      return ToolResult(
        toolId: toolId,
        success: false,
        output: '',
        errorMessage: e.toString(),
      );
    }
  }
}
