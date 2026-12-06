import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../services/location_search_service.dart';
import 'hikers_text_input.dart';

class LocationSearchField extends StatefulWidget {
  final TextEditingController controller;
  final FocusNode? focusNode;
  final String hintText;
  final IconData icon;
  final Color iconColor;
  final bool enabled;
  final ValueChanged<SaLocationPlace> onPlaceSelected;
  final ValueChanged<String>? onTextChanged;
  final VoidCallback? onUseCurrentLocation;
  final bool isLocating;

  const LocationSearchField({
    super.key,
    required this.controller,
    this.focusNode,
    required this.hintText,
    required this.icon,
    required this.iconColor,
    this.enabled = true,
    required this.onPlaceSelected,
    this.onTextChanged,
    this.onUseCurrentLocation,
    this.isLocating = false,
  });

  @override
  State<LocationSearchField> createState() => _LocationSearchFieldState();
}

class _LocationSearchFieldState extends State<LocationSearchField> {
  late final FocusNode _focusNode;
  bool _ownsFocusNode = false;
  bool _showSuggestions = false;
  bool _isSearching = false;
  List<SaLocationPlace> _suggestions = [];
  Timer? _debounce;
  CancelToken? _cancelToken;

  @override
  void initState() {
    super.initState();
    if (widget.focusNode != null) {
      _focusNode = widget.focusNode!;
    } else {
      _focusNode = FocusNode();
      _ownsFocusNode = true;
    }
    _focusNode.addListener(_handleFocusChange);
    _suggestions = LocationSearchService.filterPopular(widget.controller.text);
  }

  void _handleFocusChange() {
    if (!mounted) return;
    if (_focusNode.hasFocus) {
      setState(() {
        _showSuggestions = true;
        _suggestions = LocationSearchService.filterPopular(widget.controller.text);
      });
      if (widget.controller.text.trim().length >= 2) {
        _scheduleSearch(widget.controller.text);
      }
    } else {
      Future.delayed(const Duration(milliseconds: 180), () {
        if (mounted && !_focusNode.hasFocus) {
          setState(() => _showSuggestions = false);
        }
      });
    }
  }

  void _scheduleSearch(String query) {
    _debounce?.cancel();
    _cancelToken?.cancel();

    final instant = LocationSearchService.filterPopular(query);
    setState(() {
      _showSuggestions = true;
      _suggestions = instant;
      _isSearching = query.trim().length >= 2;
    });

    if (query.trim().length < 2) return;

    _debounce = Timer(const Duration(milliseconds: 300), () async {
      final token = CancelToken();
      _cancelToken = token;
      final found = await LocationSearchService.searchSouthAfrica(
        query,
        cancelToken: token,
      );
      if (!mounted || token.isCancelled) return;
      setState(() {
        _suggestions = found;
        _isSearching = false;
      });
    });
  }

  void _selectPlace(SaLocationPlace place) {
    _debounce?.cancel();
    _cancelToken?.cancel();
    widget.controller.text = place.fullAddress;
    widget.onPlaceSelected(place);
    setState(() {
      _showSuggestions = false;
      _isSearching = false;
    });
    _focusNode.unfocus();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _cancelToken?.cancel();
    _focusNode.removeListener(_handleFocusChange);
    if (_ownsFocusNode) {
      _focusNode.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Icon(widget.icon, size: 15, color: widget.iconColor),
            const SizedBox(width: 6),
            Expanded(
              child: HikersTextInput(
                controller: widget.controller,
                focusNode: _focusNode,
                enabled: widget.enabled,
                style: const TextStyle(color: Colors.white, fontSize: 12),
                hintText: widget.hintText,
                hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                onTap: () {
                  if (!widget.enabled) return;
                  setState(() {
                    _showSuggestions = true;
                    _suggestions = LocationSearchService.filterPopular(widget.controller.text);
                  });
                },
                onChanged: (val) {
                  widget.onTextChanged?.call(val);
                  _scheduleSearch(val);
                },
              ),
            ),
            if (_isSearching || widget.isLocating)
              const Padding(
                padding: EdgeInsets.only(left: 6),
                child: SizedBox(
                  width: 12,
                  height: 12,
                  child: CircularProgressIndicator(
                    strokeWidth: 1.8,
                    color: Color(0xFFF59E0B),
                  ),
                ),
              )
            else if (widget.enabled && widget.controller.text.isNotEmpty)
              InkWell(
                onTap: () {
                  widget.controller.clear();
                  widget.onTextChanged?.call('');
                  _scheduleSearch('');
                  _focusNode.requestFocus();
                },
                borderRadius: BorderRadius.circular(10),
                child: const Padding(
                  padding: EdgeInsets.all(4),
                  child: Icon(Icons.close, size: 14, color: Color(0xFF94A3B8)),
                ),
              ),
            if (widget.onUseCurrentLocation != null && widget.enabled)
              Padding(
                padding: const EdgeInsets.only(left: 4),
                child: Tooltip(
                  message: 'Use my current location',
                  child: InkWell(
                    onTap: widget.isLocating
                        ? null
                        : () {
                            setState(() => _showSuggestions = false);
                            _focusNode.unfocus();
                            widget.onUseCurrentLocation!();
                          },
                    borderRadius: BorderRadius.circular(8),
                    child: Container(
                      padding: const EdgeInsets.all(5),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0F172A),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFF334155)),
                      ),
                      child: const Icon(
                        Icons.my_location,
                        size: 13,
                        color: Color(0xFFF59E0B),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
        if (_showSuggestions && widget.enabled)
          Container(
            margin: const EdgeInsets.only(top: 6),
            constraints: const BoxConstraints(maxHeight: 220),
            decoration: BoxDecoration(
              color: const Color(0xFF0B1320),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: const Color(0xFF334155)),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (widget.onUseCurrentLocation != null)
                  InkWell(
                    onTap: widget.isLocating
                        ? null
                        : () {
                            setState(() => _showSuggestions = false);
                            _focusNode.unfocus();
                            widget.onUseCurrentLocation!();
                          },
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      decoration: const BoxDecoration(
                        color: Color(0xFF111C2E),
                        borderRadius: BorderRadius.vertical(top: Radius.circular(9)),
                        border: Border(
                          bottom: BorderSide(color: Color(0xFF1E293B)),
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            widget.isLocating ? Icons.gps_not_fixed : Icons.my_location,
                            size: 14,
                            color: const Color(0xFFF59E0B),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  widget.isLocating
                                      ? 'Detecting your current location...'
                                      : 'Use my current location',
                                  style: const TextStyle(
                                    color: Color(0xFFFCD34D),
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const Text(
                                  'Auto-detect live GPS & street address',
                                  style: TextStyle(
                                    color: Color(0xFF94A3B8),
                                    fontSize: 9,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const Text(
                            'GPS',
                            style: TextStyle(
                              color: Color(0xFFF59E0B),
                              fontSize: 9,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: const BoxDecoration(
                    color: Color(0xFF0F172A),
                    borderRadius: BorderRadius.vertical(top: Radius.circular(9)),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        widget.controller.text.trim().length < 2
                            ? 'Popular SA Locations'
                            : _isSearching
                                ? 'Searching South Africa...'
                                : '${_suggestions.length} found in South Africa',
                        style: const TextStyle(
                          color: Color(0xFF94A3B8),
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const Text(
                        'TAP TO SELECT',
                        style: TextStyle(
                          color: Color(0xFFF59E0B),
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ),
                if (_suggestions.isEmpty)
                  const Padding(
                    padding: EdgeInsets.all(10),
                    child: Text(
                      'No matching SA location yet. Try a mall, street, or town (e.g. Polokwane, Sandton, Hatfield).',
                      style: TextStyle(color: Color(0xFF64748B), fontSize: 10),
                    ),
                  )
                else
                  Flexible(
                    child: ListView.separated(
                      shrinkWrap: true,
                      padding: EdgeInsets.zero,
                      itemCount: _suggestions.length,
                      separatorBuilder: (_, __) => const Divider(
                        height: 1,
                        color: Color(0xFF1E293B),
                      ),
                      itemBuilder: (context, idx) {
                        final place = _suggestions[idx];
                        return InkWell(
                          onTap: () => _selectPlace(place),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                            child: Row(
                              children: [
                                Icon(
                                  place.isLiveResult ? Icons.public : Icons.place,
                                  size: 14,
                                  color: place.isLiveResult
                                      ? const Color(0xFF10B981)
                                      : const Color(0xFFF59E0B),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        place.name,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 11,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                      Text(
                                        place.subtitle,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          color: Color(0xFF94A3B8),
                                          fontSize: 10,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 6),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF1E293B),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    place.region,
                                    style: const TextStyle(
                                      color: Color(0xFFF59E0B),
                                      fontSize: 9,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
          ),
      ],
    );
  }
}
