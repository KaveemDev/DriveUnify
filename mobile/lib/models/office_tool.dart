import 'package:flutter/foundation.dart';

/// Categories for built-in Office & Developer Tools.
enum ToolCategory {
  text('Text & Markdown'),
  data('JSON & CSV'),
  encoding('Encoding & Hash'),
  diff('Compare & Diff'),
  cleanup('Text Cleanup'),
  pdf('PDF Utilities'),
  image('Image Utilities'),
  archive('Archive & Bundle'),
  cloud('Cloud Shortcuts');

  const ToolCategory(this.label);

  final String label;
}

/// Definition of an on-device or cloud-assisted Office Tool.
@immutable
class OfficeTool {
  const OfficeTool({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    this.isOnDevice = true,
    this.supportsSecondaryInput = false,
  });

  final String id;
  final String name;
  final String description;
  final ToolCategory category;
  final bool isOnDevice;
  final bool supportsSecondaryInput;
}

/// Output produced by running an [OfficeTool].
@immutable
class ToolResult {
  const ToolResult({
    required this.toolId,
    required this.output,
    required this.success,
    this.summary,
    this.errorMessage,
  });

  final String toolId;
  final String output;
  final bool success;
  final String? summary;
  final String? errorMessage;
}
