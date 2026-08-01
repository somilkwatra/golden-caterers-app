export interface MenuItem {
  id: string;
  name: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  items: MenuItem[];
  maxSelect?: number;
}
