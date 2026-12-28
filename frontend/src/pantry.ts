/** Friendly browsing groups for the exact ingredient names in the recipe catalog. */
export const COMMON = [
  'eggs', 'instant ramen', 'bread', 'microwave rice', 'milk', 'cheese',
  'banana', 'frozen mixed vegetables', 'canned tuna', 'pasta', 'butter', 'soy sauce',
]

const GROUPS: [string, string[]][] = [
  ['Produce', ['apple','avocado','banana','basil','bell pepper','berries','carrots','cucumber','garlic','green onions','lemon','lettuce','lime','mushrooms','onion','potatoes','spinach','tomatoes']],
  ['Fridge & dairy', ['butter','cheddar','cheese','cream','cream cheese','eggs','feta','hummus','kimchi','milk','mozzarella','parmesan','plain greek yogurt','yogurt']],
  ['Proteins & beans', ['black beans','canned tuna','chicken','chickpeas','cooked sausage','cooked shrimp','deli turkey','lentils','tofu']],
  ['Pantry & grains', ['bread','canned corn','flour','instant ramen','macaroni','microwave rice','pasta','quinoa','rice','rice paper','rolled oats','tortillas','vegetable broth']],
  ['Freezer', ['frozen dumplings','frozen mixed vegetables','frozen peas','frozen strawberries']],
  ['Sauces & seasoning', ['baking powder','black pepper','cinnamon','cocoa powder','garlic powder','honey','italian seasoning','marinara sauce','mayonnaise','miso paste','mustard','oil','olive oil','paprika','pesto','rice vinegar','salsa','salt','seaweed','sesame oil','soy sauce','sriracha','sugar']],
  ['Snacks & extras', ['almonds','chocolate chips','crackers','granola','peanut butter','pretzels','raisins']],
]

export function groupIngredients(ingredients: string[]): [string, string[]][] {
  const remaining = new Set(ingredients)
  const groups: [string, string[]][] = GROUPS.map(([label, names]) => {
    const found = names.filter(item => remaining.delete(item)).sort()
    return [label, found]
  })
  if (remaining.size) groups.push(['Other', [...remaining].sort()])
  return groups.filter(([, items]) => items.length > 0)
}
