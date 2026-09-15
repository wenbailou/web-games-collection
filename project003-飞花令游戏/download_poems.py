import requests
import json
import re

# 下载唐诗三百首
url = "https://raw.githubusercontent.com/chinese-poetry/chinese-poetry/master/json/poet.tang.300.json"
response = requests.get(url)
poems_data = response.json()

print(f"成功获取 {len(poems_data)} 首唐诗")

# 常用关键字
keywords = ['月', '花', '春', '风', '雨', '山', '水', '云', '酒', '情', '人', '雪', '秋', '冬', '夏', '日', '家']

# 按关键字分类诗歌
poems_by_keyword = {kw: [] for kw in keywords}

for poem in poems_data:
    title = poem.get('title', '')
    author = poem.get('author', '')
    # 合并所有段落
    content = ''.join(poem.get('paragraphs', []))

    # 检查每个关键字
    for kw in keywords:
        if kw in content:
            poems_by_keyword[kw].append({
                'poem': content,
                'author': author
            })

# 输出结果
for kw in keywords:
    print(f"{kw}: {len(poems_by_keyword[kw])} 首")

# 保存为JSON文件
with open('poems_by_keyword.json', 'w', encoding='utf-8') as f:
    json.dump(poems_by_keyword, f, ensure_ascii=False, indent=2)

print("\n数据已保存到 poems_by_keyword.json")
