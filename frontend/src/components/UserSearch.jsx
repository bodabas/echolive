import { useEffect, useState } from "react";
import client from "../api/client";

export default function UserSearch({onConversationStarted}) {
    const [query, setQuery]=useState('');
    const [results, setResults]=useState([]);

    useEffect(()=>{
        const term =query.trim();
        if(term.length<2){
            return;
        }

        const timer=setTimeout(()=>{
            client.get('/users', {params: {search: term}})
            .then((res)=>setResults(res.data));
        }, 300);

        

        return()=>clearTimeout(timer);
    }, [query]);

    const visibleResults=query.trim().length>=2?results:[];

    async function handleSelect(userId){
        const res=await client.post('/conversations/private',{userId});
        setQuery('');
        setResults([]);
        onConversationStarted(res.data.id);
    }

    return(
        <div className="user-search">
            <input 
                type="text"
                placeholder="Kullanıcı ara..."
                value={query}
                onChange={(e)=>setQuery(e.target.value)} 
            />
            {visibleResults.map((u)=>(
                <div key={u.id} className="search-result" onClick={()=>handleSelect(u.id)}>
                    {u.username}
                </div>
            ))}
        </div>
    );
}