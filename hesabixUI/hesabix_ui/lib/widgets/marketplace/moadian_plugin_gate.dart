import 'package:flutter/material.dart';

/// سامانه مودیان در آبان به‌صورت پیش‌فرض و یکپارچه برای کسب‌وکارها فعال است.
class MoadianPluginGate extends StatefulWidget {
  final int businessId;
  final Widget child;

  const MoadianPluginGate({
    super.key,
    required this.businessId,
    required this.child,
  });

  @override
  State<MoadianPluginGate> createState() => _MoadianPluginGateState();
}

class _MoadianPluginGateState extends State<MoadianPluginGate> {
  @override
  Widget build(BuildContext context) {
    // سامانه مودیان به‌صورت یکپارچه و داخلی در آبان فعال است.
    return widget.child;
  }
}
