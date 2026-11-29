// Shape of one scraped price point. Everything a reader needs to audit the number is here,
// because an unattributed price on a site like this is just a rumour with better CSS.
//
// {
//   id:        'anthropic.pro',            stable; used as the row key and drift-detection key
//   vendor:    'Anthropic',
//   tier:      1,                          1 = Anthropic/OpenAI/Copilot, 2 = Kimi, 3 = Qwen/DeepSeek/Xiaomi/GLM
//   product:   'Claude',                   consumer/product family
//   plan:      'Pro',                      plan label as the vendor writes it
//   kind:      'subscription' | 'api',     subscription = flat fee; api = per-token metered
//   currency:  'USD' | 'CNY',              never converted between the two, see README
//   monthly:   20,                         normalised to per-month for sorting/display
//   display:   '$20/mo',                   what we print; keeps annual deals honest
//   quota:     '5h + weekly limits',       plans at equal prices are not comparable without this
//   offPeak:   null | '-50% off-peak',
//   sourceUrl: 'https://...',              the page that carried the number
//   fetchedAt: ISO string,
//   strategy:  'direct' | 'jina',
//   raw:       'Pro For everyday work $17 ...'   exact matched context, our proof
// }
