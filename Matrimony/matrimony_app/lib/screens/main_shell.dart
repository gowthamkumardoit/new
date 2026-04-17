import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../config/app_localizations.dart';
import '../providers/chat_provider.dart';
import 'home/home_screen.dart';
import 'search/search_screen.dart';
import 'matches/matches_screen.dart';
import 'chat/chat_list_screen.dart';
import 'settings/settings_screen.dart';

class MainShell extends StatefulWidget {
  final VoidCallback onLogout;

  const MainShell({super.key, required this.onLogout});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _currentIndex = 0;

  late final List<Widget> _screens;

  @override
  void initState() {
    super.initState();
    _screens = [
      const HomeScreen(),
      const SearchScreen(),
      const MatchesScreen(),
      const ChatListScreen(),
      SettingsScreen(onLogout: widget.onLogout),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);

    return Scaffold(
      body: IndexedStack(
        index: _currentIndex,
        children: _screens,
      ),
      bottomNavigationBar: Consumer<ChatProvider>(
        builder: (context, chatProvider, _) {
          return BottomNavigationBar(
            currentIndex: _currentIndex,
            onTap: (index) => setState(() => _currentIndex = index),
            items: [
              BottomNavigationBarItem(
                icon: const Icon(Icons.home_outlined),
                activeIcon: const Icon(Icons.home),
                label: l.get('home'),
              ),
              BottomNavigationBarItem(
                icon: const Icon(Icons.search),
                activeIcon: const Icon(Icons.search),
                label: l.get('search'),
              ),
              BottomNavigationBarItem(
                icon: const Icon(Icons.favorite_outline),
                activeIcon: const Icon(Icons.favorite),
                label: l.get('matches'),
              ),
              BottomNavigationBarItem(
                icon: Badge(
                  isLabelVisible: chatProvider.totalUnread > 0,
                  label: Text('${chatProvider.totalUnread}'),
                  backgroundColor: AppTheme.primaryColor,
                  child: const Icon(Icons.chat_bubble_outline),
                ),
                activeIcon: Badge(
                  isLabelVisible: chatProvider.totalUnread > 0,
                  label: Text('${chatProvider.totalUnread}'),
                  backgroundColor: AppTheme.primaryColor,
                  child: const Icon(Icons.chat_bubble),
                ),
                label: l.get('chat'),
              ),
              BottomNavigationBarItem(
                icon: const Icon(Icons.person_outline),
                activeIcon: const Icon(Icons.person),
                label: l.get('profile_settings'),
              ),
            ],
          );
        },
      ),
    );
  }
}
