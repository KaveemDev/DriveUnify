import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../models/office_tool.dart';
import '../../services/office_tools_engine.dart';

class ToolWorkspaceScreen extends StatefulWidget {
  const ToolWorkspaceScreen({super.key, required this.tool});

  final OfficeTool tool;

  @override
  State<ToolWorkspaceScreen> createState() => _ToolWorkspaceScreenState();
}

class _ToolWorkspaceScreenState extends State<ToolWorkspaceScreen> {
  final TextEditingController _inputController = TextEditingController();
  final TextEditingController _secondaryController = TextEditingController();
  final OfficeToolsEngine _engine = const OfficeToolsEngine();
  ToolResult? _result;

  @override
  void dispose() {
    _inputController.dispose();
    _secondaryController.dispose();
    super.dispose();
  }

  void _run() {
    final res = _engine.execute(
      toolId: widget.tool.id,
      input: _inputController.text,
      secondaryInput: widget.tool.supportsSecondaryInput
          ? _secondaryController.text
          : '',
    );
    setState(() => _result = res);
  }

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(title: Text(widget.tool.name)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          Text(
            widget.tool.description,
            style: Theme.of(context)
                .textTheme
                .bodySmall
                ?.copyWith(color: c.textSecondary),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _inputController,
            maxLines: 6,
            decoration: const InputDecoration(
              labelText: 'Primary Input',
              alignLabelWithHint: true,
            ),
          ),
          if (widget.tool.supportsSecondaryInput) ...<Widget>[
            const SizedBox(height: 12),
            TextField(
              controller: _secondaryController,
              maxLines: 5,
              decoration: const InputDecoration(
                labelText: 'Secondary Input (Compare)',
                alignLabelWithHint: true,
              ),
            ),
          ],
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: _run,
              icon: const Icon(Icons.play_arrow_rounded, size: 18),
              label: const Text('Run Tool'),
            ),
          ),
          if (_result != null) ...<Widget>[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: c.bgSurface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(
                  color: _result!.success ? c.border : c.danger,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Row(
                    children: <Widget>[
                      Expanded(
                        child: Text(
                          _result!.summary ??
                              (_result!.success ? 'Output' : 'Error'),
                          style:
                              Theme.of(context).textTheme.labelLarge?.copyWith(
                                    color: _result!.success
                                        ? c.textPrimary
                                        : c.danger,
                                    fontWeight: FontWeight.w600,
                                  ),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Copy output',
                        icon: const Icon(Icons.copy_rounded, size: 18),
                        onPressed: () {
                          Clipboard.setData(
                            ClipboardData(text: _result!.output),
                          );
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Output copied.')),
                          );
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  SelectableText(
                    _result!.success
                        ? _result!.output
                        : (_result!.errorMessage ?? 'Execution failed.'),
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          fontFamily: 'monospace',
                          color: c.textPrimary,
                        ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
