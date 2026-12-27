import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/office_tool.dart';
import '../../services/office_tools_engine.dart';
import 'tool_workspace_screen.dart';

class OfficeToolsScreen extends StatefulWidget {
  const OfficeToolsScreen({super.key});

  @override
  State<OfficeToolsScreen> createState() => _OfficeToolsScreenState();
}

class _OfficeToolsScreenState extends State<OfficeToolsScreen> {
  String _query = '';
  ToolCategory? _selectedCategory;
  bool _onDeviceOnly = false;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final tools = OfficeToolsEngine.tools.where((t) {
      if (_onDeviceOnly && !t.isOnDevice) return false;
      if (_selectedCategory != null && t.category != _selectedCategory) {
        return false;
      }
      final q = _query.trim().toLowerCase();
      if (q.isNotEmpty &&
          !t.name.toLowerCase().contains(q) &&
          !t.description.toLowerCase().contains(q)) {
        return false;
      }
      return true;
    }).toList();

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(title: const Text('Document Tools')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search 9-category tools...',
              prefixIcon: Icon(Icons.search_rounded, size: 20),
              isDense: true,
            ),
            onChanged: (v) => setState(() => _query = v),
          ),
          const SizedBox(height: 10),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: <Widget>[
                FilterChip(
                  label: const Text('On-Device Only'),
                  selected: _onDeviceOnly,
                  onSelected: (v) => setState(() => _onDeviceOnly = v),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: const Text('All'),
                  selected: _selectedCategory == null,
                  onSelected: (_) => setState(() => _selectedCategory = null),
                ),
                ...ToolCategory.values.map(
                  (cat) => Padding(
                    padding: const EdgeInsets.only(left: 8),
                    child: ChoiceChip(
                      label: Text(cat.label),
                      selected: _selectedCategory == cat,
                      onSelected: (_) =>
                          setState(() => _selectedCategory = cat),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          ...tools.map(
            (tool) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Material(
                color: c.bgSurface,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                  side: BorderSide(color: c.border),
                ),
                clipBehavior: Clip.antiAlias,
                child: ListTile(
                title: Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        tool.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 7,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: tool.isOnDevice ? c.successSoft : c.accentSoft,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        tool.isOnDevice ? 'ON-DEVICE' : 'CLOUD',
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: tool.isOnDevice ? c.success : c.accent,
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                    ),
                  ],
                ),
                subtitle: Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    '${tool.category.label} • ${tool.description}',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: c.textSecondary,
                        ),
                  ),
                ),
                trailing: Icon(Icons.chevron_right_rounded, color: c.textMuted),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => ToolWorkspaceScreen(tool: tool),
                  ),
                ),
              ),
            ),
            ),
          ),
        ],
      ),
    );
  }
}
